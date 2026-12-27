const {execFileSync} = require('node:child_process')
const assert = require('node:assert/strict')
const {randomBytes} = require('node:crypto')
const fs = require('node:fs')
const vm = require('node:vm')
const wait = ms => new Promise(resolve => setTimeout(resolve, ms))
process.chdir(__dirname + '/..')
const project = 'xhqa' + randomBytes(6).toString('hex')
const compose = (...args) => ['compose','-p',project,'-f','compose.yaml','-f','compose.qa.yaml',...(level===4?['-f','qa/coverage.yaml']:[]),...args]
const docker = (args, input) => execFileSync('docker',args,{input,encoding:'utf8',stdio:['pipe','pipe','inherit']}).trim()
const sql = query => docker(compose('exec','-T','database','sh','-c',
    'MYSQL_PWD=$MYSQL_PASSWORD mysql -u$MYSQL_USER -N --default-character-set=utf8mb4 $MYSQL_DATABASE'),query+';\n')

const level=Number(process.argv[2])
const {diff,overlay}=JSON.parse(fs.readFileSync(0,'utf8'))
async function test() {
  const config = JSON.parse(docker(compose('config','--format','json')))
  const {web,database} = config.services
  assert.equal(config.name,project)
  assert.equal(web.ports.length,1)
  assert.equal(web.ports[0].host_ip,'127.0.0.1')
  assert(!database.ports)
  assert(database.volumes.some(v=>v.target==='/var/lib/mysql' && v.type==='tmpfs'))
  assert(database.volumes.every(v=>v.type==='tmpfs'||(v.read_only && v.target.startsWith('/docker-entrypoint-initdb.d/'))))
  assert(web.volumes.every(v=>v.type==='volume' && config.volumes[v.source].name.startsWith(project+'_')))
  assert.equal(web.environment.XIUHUA_OTP_TEST_ONLY,'false')
  try {
    const coverage=level===4?require('./coverage.cjs')(project,docker,compose):null
    docker(compose('up','-d','--no-build','--pull','never'))
    if(level===2) for(const name of overlay){
      docker(compose('cp',name,'web:/usr/local/tomcat/webapps/xiuhua/'+name.slice('src/main/webapp/'.length)))
    }
    docker(compose('exec','-T','web','sh','-ec',
      'cd /usr/local/tomcat/webapps/xiuhua && test -f front/index.jsp && test -f WEB-INF/storefront/menu.jspf && '+
      'test ! -e front/showcase-business.html && test ! -e resources/ueditor && test ! -e WEB-INF/classes/doc/sys_user.sql && '+
      'test ! -e front/layui && test ! -e front/elementui && test -z "$(ls -A upload)"'))
    console.log('PASS packaged storefront without legacy modules, private SQL or sample uploads')
    const port = docker(compose('port','web','8080'))
    assert.match(port,/^127\.0\.0\.1:\d+$/)
    const base = 'http://'+port+'/xiuhua/'
    const password = randomBytes(12).toString('hex')
    assert.equal(sql('SELECT COUNT(*) FROM customers'),'0')
    sql("INSERT INTO users(username,password) VALUES ('qaowner','"+password+"');"+
      "INSERT INTO customers(id,gerenzhanghao,mima,xingming) VALUES (701,'qaA','"+password+"','A'),(702,'qaB','"+password+"','B'),(703,'qaInactive','','Inactive');"+
      "INSERT INTO address(id,userid,address,name,phone,isdefault) VALUES (701,701,'Synthetic 1','A','+70000000001','是')")
    const goodid = Number(sql('SELECT id FROM dishes WHERE showcaseorder=1'))
    assert(goodid>0)
    for(let i=0;i<60;i++){
      if(await fetch(base+'front/index.jsp').then(r=>r.ok).catch(()=>false)) break
      await wait(1000)
    }
    const post = async (path,token,data,code=0) => {
      const form = data instanceof URLSearchParams
      const response = await fetch(base+path,{method:'POST',redirect:'error',signal:AbortSignal.timeout(15000),
        headers:{Token:token,'Content-Type':form?'application/x-www-form-urlencoded':'application/json'},
        body:form?data:JSON.stringify(data)})
      assert.match(response.headers.get('content-type')||'',/json/i,path+' HTTP '+response.status)
      const result = await response.json()
      assert.equal(result.code,code,path+' returned '+result.code)
      return result
    }
    const legal=require('./legal.cjs')
    const login = async (username,admin=false) => (await post((admin?'users':'yonghu')+'/login','',new URLSearchParams({username,password,...(admin?{}:legal.terms)}))).token
    const a=await login('qaA'), b=await login('qaB'), owner=await login('qaowner',true)
    assert(a&&b&&owner&&a!==b)
    const inactive=await fetch(base+'yonghu/login',{method:'POST',body:new URLSearchParams({username:'qaInactive',password,...legal.terms})})
    const denied=await inactive.json()
    assert(denied.code!==0 && !denied.token,'unusable credential accepted')
    console.log('PASS isolated fixtures and three logins')
    const line={goodid,tablename:'xiaochixinxi',buynumber:1}
    await post('cart/save',a,{...line,price:480,goodname:'QA'})
    const id=Number(sql('SELECT id FROM cart WHERE userid=701'))
    assert(id>0)
    for(const n of [2,1]){
      await post('cart/update',a,{id,buynumber:n})
      assert.equal(sql('SELECT buynumber FROM cart WHERE userid=701'),String(n))
    }
    if(level===2){
      console.log('PASS cart +/-')
      return await require('./browser.cjs')(base,level)
    }
    const context={base,a,b,owner,post,sql,login,password,goodid}
    await require('./cart.cjs')(context)
    console.log('PASS cart ownership, prices and batch atomicity')
    const order={mode:'delivery',addressId:701,items:[{...line,cartId:id}],requestId:'a'.repeat(32)}
    order.quoteId=(await post('checkout/quote',a,order)).data.quoteId
    await legal.verify(context,order)
    Object.assign(order,legal.offer)
    const submit=()=>post('checkout/submit',a,order)
    const result=(await submit()).data
    assert.equal(Number(result.subtotal),480)
    assert.equal((await submit()).data.alreadySubmitted,true)
    assert.equal(sql('SELECT COUNT(*) FROM orders WHERE userid=701'),'1')
    assert.equal(sql('SELECT COUNT(*) FROM cart WHERE userid=701'),'0')
    await post('orders/admin/transition',owner,{orderid:result.orderId,action:'accept'})
    assert.equal(sql('SELECT status FROM orders WHERE userid=701'),'已接单')
    legal.checkOrder(sql,result.orderId)
    console.log('PASS cart +/-, checkout, retry, acceptance')
    // Each check gets its own error report. A failure still blocks the snapshot.
    const failures=[]
    async function check(name, run) {
      try { await run() }
      catch (error) {
        console.error('FAIL '+name+' '+error.stack)
        failures.push(name)
      }
    }
    await check('media',()=>require('./media.cjs')({...context,docker,compose,project}))
    await check('admin',()=>require('./admin.cjs')(context))
    await check('identity',async ()=>{
      await require('./identity.cjs')(context)
      console.log('PASS roles, avatar privacy, access revocation and logout')
    })
    await check('profile',()=>require('./profile.cjs')(context))
    await check('orders',()=>require('./orders.cjs')(context))
    await check('commerce',()=>require('./commerce.cjs')(context))
    await check('storefront',()=>require('./browser.cjs')(base,level,{a,goodid}))
    await check('privacy UI',()=>require('./legal-browser.cjs')(context))
    await check('privacy OTP',()=>require('./legal-otp.cjs')({...context,docker,compose,project}))
    await check('schema',()=>{
      const drill=fs.readFileSync('qa/schema-upgrade.sh','utf8').replaceAll('\r\n','\n')
      console.log(docker(compose('exec','-T','database','sh','-s','--',project),drill))
    })
    await check('recovery',()=>require('./acceptance.cjs')({base,sql,docker,compose,project}))
    const amounts=sql("SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() "+
      "AND CONCAT(table_name,'.',column_name) IN ('cart.price','cart.discountprice','orders.price','orders.total',"+
      "'orders.discountprice','orders.discounttotal','dishes.price','customers.money') "+
      "AND data_type='decimal' AND numeric_scale=2")
    assert.equal(amounts,'8','DB01 decimal columns')
    console.log('PASS DB01 fixed precision')
    if(coverage) await check('coverage',coverage)
    assert(!failures.length,'failed groups: '+failures.join(', '))
  } finally {
    docker(compose('down','-v'))
  }
}

async function main(){
  for(const name of diff){
    if(!fs.existsSync(name)) continue
    if(name.endsWith('.css')){
      const css=fs.readFileSync(name,'utf8').replace(/\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g,'')
      let depth=0
      for(const token of css.match(/[{}]/g)||[]) {
        depth+=token==='{'?1:-1
        assert(depth>=0,name+' unexpected }')
      }
      assert.equal(depth,0,name+' unmatched braces')
    }
  }
  for(const name of [...fs.readdirSync('qa').filter(f=>f.endsWith('.cjs')).map(f=>'qa/'+f),'compose.qa.yaml','src/test/java/com/utils/PasswordSecurityTest.java']){
    const source=fs.readFileSync(name,'utf8')
    assert(!/[ \t]+$/m.test(source),name+' trailing whitespace')
    if(name.endsWith('.cjs')) new vm.Script(source)
  }
  const front='src/main/webapp/front/'
  for(const d of [front+'assets/','src/main/webapp/resources/js/']){
    for(const f of fs.readdirSync(d).filter(f=>f.endsWith('.js')&&(d.startsWith(front)||f.startsWith('xiuhua'))))
      new vm.Script(fs.readFileSync(d+f,'utf8'),{filename:f})
  }
  const home=fs.readFileSync(front+'index.jsp','utf8')
  const templateRoot='src/main/webapp/WEB-INF/storefront/'
  const includes=source=>[...source.matchAll(/include file="\/WEB-INF\/storefront\/([^"]+)"/g)].map(m=>m[1])
  const publicParts=includes(home)
  const adminHome=fs.readFileSync('src/main/webapp/index.jsp','utf8')
  const adminParts=includes(adminHome)
  const versions=source=>new Map([...source.matchAll(/(?:src|href)="(?:\.\/|front\/)assets\/([\w-]+\.(?:css|js))(?:\?v=([^"]+))?"/g)]
    .map(([,file,version])=>[file,version]))
  const publicAssets=versions(home), adminAssets=versions(adminHome)
  for(const name of ['menu.js','menu.css','locale.js','static-copy.js','catalog.js','dish-card.js','cart-images.js']){
    assert(publicAssets.get(name),'missing version for '+name)
    assert.equal(adminAssets.get(name), publicAssets.get(name),'admin and public cache versions differ for '+name)
  }
  assert(!publicParts.includes('editor.jspf'),'public storefront includes admin editor')
  assert.equal(new Set(publicParts).size,publicParts.length,'duplicate public fragments')
  assert.deepEqual(adminParts.sort(),['dish.jspf','editor.jspf','menu.jspf'])
  const fragments=[...new Set([...publicParts,...adminParts])].sort()
  assert.deepEqual(fragments,fs.readdirSync(templateRoot).sort(),'missing or orphaned page fragments')
  for(const name of [front+'index.jsp',...fragments.map(f=>templateRoot+f)]){
    const text=fs.readFileSync(name,'utf8')
    assert(!/<style\b|<script(?![^>]*\bsrc=)/i.test(text),name+' needs external CSS and JS')
    for(const [,file] of text.matchAll(/(?:src|href)="(\.\.?\/[^?#"]+\.(?:css|js|jpg|png))\b/g)){
      assert(fs.existsSync(front+file),name+' missing asset '+file)
    }
  }
  assert(!process.argv.includes('--negative-control'),'intentional failure before candidate build')
  require('./quality.cjs')()
  if(level===1)return
  if(level>=3)execFileSync(process.execPath,['--test','qa/acceptance.test.cjs'],{stdio:'inherit'})
  if(level>=3)execFileSync('docker',['build','-t','xiuhua-phase1:qa','.'],{stdio:'inherit'})
  await test()
  if(level===4){
    execFileSync(process.execPath,['qa/dependencies.cjs'],{stdio:'inherit'})
    console.log('PASS L4 local checks only. External merchant validation and release approval outstanding.')
  }
  console.log('PASS local regression checks')
}
main().catch(e=>{console.error(e.stack);process.exitCode=1})
