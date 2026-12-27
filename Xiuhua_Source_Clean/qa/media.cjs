'use strict'
const fs = require('node:fs')
const assert = require('node:assert/strict')
const { createHash } = require('node:crypto')

// Only called after suite.cjs verifies the random project, loopback and tmpfs.
module.exports = async function testMedia({base,owner,post,sql,docker,compose,project}) {
  assert.match(project,/^xhqa[0-9a-f]{12}$/)
  assert.match(base,/^http:\/\/127\.0\.0\.1:\d+\/xiuhua\/$/)
  const id=Number(sql('SELECT id FROM dishes WHERE showcaseorder=2'))
  assert(id>0)
  const snapshot=()=>sql("SELECT COALESCE(HEX(meishitupian),'null'),price,category_id FROM dishes WHERE id="+id)
  const before=snapshot()
  const metadata=()=>sql('SELECT object_name,file_sha256 FROM xiuhua_dish_media WHERE active_dish_id='+id)
  const files=()=>docker(compose('exec','-T','web','sh','-c',
    'test "$XIUHUA_ENV" = qa && find /var/lib/xiuhua-media -name "dish-'+id+'-*" | sort'))
  const send=async (action,name,expected=0)=>{
    const data=new FormData()
    data.append('id',id)
    if(name) data.append('file',new Blob([fs.readFileSync('src/main/webapp/front/assets/site-images/'+name)]),name)
    const response=await fetch(base+'site-media/admin/dish-'+action,{
      method:'POST',headers:{Token:owner},body:data,signal:AbortSignal.timeout(20000)})
    assert.match(response.headers.get('x-request-id')||'',/^[a-f0-9-]{36}$/)
    const result=await response.json()
    assert.equal(result.code,expected,action+' status '+result.code)
    if(expected===500) assert.equal(result.errorType,'internal')
  }
  const verify=async ()=>{
    const [key,digest]=metadata().split('\t')
    assert.match(key,/^dish-\d+-[a-f0-9-]{36}\.(jpg|png)$/)
    const image=await fetch(base+'site-media/dish/'+id)
    assert.equal(image.status,200)
    assert.equal(createHash('sha256').update(Buffer.from(await image.arrayBuffer())).digest('hex'),digest)
  }
  // The storefront remains anonymous. Only the test server's admin request carries a token.
  await require('./chrome.cjs')(async ({js,send:browser,until,click})=>{
    const card = '.dish-card[data-id="'+id+'"] .dish-photo'
    const slot = 'document.querySelector('+JSON.stringify(card)+')'
    const target = JSON.stringify(base+'site-media/dish/'+id)
    const rendered = slot+'?.querySelector("img.loaded")'
    const ready = rendered+'?.naturalWidth>0 && '+rendered+'.src==='+target
    await browser('Page.navigate',{url:base+'front/index.jsp'})
    await until('unassigned dish photo placeholder',slot+'?.querySelector(".dish-placeholder") && !'+slot+'.querySelector("img")')
    await until('fonts ready','document.fonts.status==="loaded"')
    const bounds = '['+slot+'.offsetWidth,'+slot+'.offsetHeight]'
    const before = await js(bounds)
    assert(before[0]>100 && before[1]>60)
    await send('upload','intro-left.jpg')
    // Send the same notification as the editor after a successful upload.
    await js('XiuhuaImages.notifyDish(XiuhuaShowcase.root,'+id+');true')
    await until('photo refresh in the open storefront',ready)
    assert.deepEqual(await js(bounds),before)
    await click(card)
    await until('photo in details','document.querySelector("#dishDialog[open] img")?.naturalWidth>0')
    await browser('Page.navigate',{url:base+'front/index.jsp?qa=uploaded'})
    await until('uploaded image on a new visit',"location.search==='?qa=uploaded' && "+ready)
    await js(slot+'.querySelector("img.loaded").src="data:image/png;base64,AAAA";true')
    await until('image error keeps placeholder','!'+slot+'.querySelector("img") && getComputedStyle('+slot+'.querySelector(".dish-placeholder")).visibility==="visible"')
    assert.deepEqual(await js(bounds),before)
    console.log('PASS guest card placeholder, admin upload, live image, details, reload and broken image without layout shift')
  })
  await verify()
  await post('menu/update',owner,{id,meishitupian:'stale.jpg',price:Number(sql('SELECT price FROM dishes WHERE id='+id))})
  assert.equal(sql('SELECT meishitupian FROM dishes WHERE id='+id),'/xiuhua/site-media/dish/'+id)
  const status=async()=>{
    const result=await (await fetch(base+'site-media/admin/dishes',{headers:{Token:owner}})).json()
    return result.data.find(row=>Number(row.id)===id)
  }
  assert.equal((await status()).canReset,true)
  const current=metadata(), oldFiles=files()
  assert(oldFiles)
  // Force the insert to fail after the file was staged and the old pointer retired.
  sql('ALTER TABLE xiuhua_dish_media ADD UNIQUE KEY qa_rollback(dish_id)')
  try {
    await send('upload','intro-right.jpg',500)
    assert.equal(metadata(),current)
    assert.equal(files(),oldFiles)
    await verify()
  } finally { sql('ALTER TABLE xiuhua_dish_media DROP INDEX qa_rollback') }
  await send('upload','intro-right.jpg')
  assert.notEqual(metadata(),current)
  await verify()
  await send('reset')
  assert.equal(metadata(),'')
  assert.equal((await status()).canReset,false)
  await send('reset',null,400)
  assert.equal(snapshot(),before)
  assert.equal((await fetch(base+'site-media/dish/'+id)).status,404)
  assert.equal(sql('SELECT COUNT(*) FROM xiuhua_dish_media WHERE dish_id='+id+' AND retired_at IS NOT NULL'),'2')
  // Simulate the legacy read-only properties pointer without touching a host directory.
  const legacy=script=>docker(compose('exec','-T','web','sh','-ec',
    'test "$XIUHUA_ENV" = qa; test "$XIUHUA_MEDIA_DIR" = /var/lib/xiuhua-media; cd /var/lib/xiuhua-media; '+script))
  const old=Number(sql('SELECT id FROM dishes WHERE showcaseorder=3'))
  assert(old>0)
  const oldValue=sql("SELECT COALESCE(HEX(meishitupian),'null') FROM dishes WHERE id="+old)
  const original=oldValue==='null'?'NULL':"UNHEX('"+oldValue+"')"
  const restore=()=>sql('UPDATE dishes SET meishitupian='+original+' WHERE id='+old)
  const check=async()=> (await fetch(base+'site-media/dish/'+old)).status
  legacy('test ! -e dish-originals.properties && test ! -e dish-'+old+'.jpg && '+
    'cp /usr/local/tomcat/webapps/xiuhua/front/assets/site-images/intro-left.jpg dish-'+old+'.jpg && '+
    'echo "'+old+'=old.jpg" >dish-originals.properties')
  try {
    sql("UPDATE dishes SET meishitupian='/xiuhua/site-media/dish/"+old+"' WHERE id="+old)
    assert.equal(await check(),200)
    const form=new FormData()
    form.append('id',old)
    const res=await fetch(base+'site-media/admin/dish-reset',{method:'POST',headers:{Token:owner},body:form})
    assert.equal((await res.json()).code,0)
    assert.equal(sql('SELECT meishitupian FROM dishes WHERE id='+old),'old.jpg')
    assert.equal(await check(),404)
  } finally { restore() }
  console.log('PASS dish media hashes, failed transaction cleanup, replacement and exact reset')
}
