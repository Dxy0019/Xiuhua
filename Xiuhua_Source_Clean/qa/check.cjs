// Run from the business tree. Only successful runs advance the local snapshot.
const fs = require('node:fs')
const { createHash, randomUUID } = require('node:crypto')
const { execFileSync, spawnSync } = require('node:child_process')
const assert = require('node:assert/strict')
process.chdir(__dirname + '/..')
const dir = 'data/qa'
const state = dir + '/baseline.json'
const args = process.argv.slice(2)
const git = (...a) => execFileSync('git',['-c','core.fsmonitor=false',...a],{encoding:'utf8',maxBuffer:16e6})
const sha = data => createHash('sha256').update(data).digest('hex')

function snapshot(){
  const files = git('ls-files','-z','--cached','--others','--exclude-standard','--','.',
    '../.github/workflows/business-staging.yml','../deployment/xiuhua-business-release.py',
    '../deployment/test_xiuhua_business_release.py',
    '../Xiuhua_PROJECT_KNOWLEDGE_BASE').split('\0').filter(Boolean)
  const result = {}
  for(const name of files){
    if(fs.existsSync(name) && fs.statSync(name).isFile()) result[name]=sha(fs.readFileSync(name))
  }
  return result
}
function changes(before,after){
  return [...new Set([...Object.keys(before),...Object.keys(after)])].filter(k=>before[k]!==after[k])
}
function risk(name){
  if(/^(?:release\/commercial\/|commercial-release\.json$)/i.test(name)) return 4
  if(/\.md$/i.test(name)) return 1
  if(!name.startsWith('src/main/webapp/')) return 3
  if(/\.(css|woff2?|ttf|png|jpe?g|webp)$/i.test(name)) return 1
  if(/\/front\/(assets\/[^/]*(menu|cart|favou?rite|gallery|locale|navigation|storefront|catalog|dish-card)[^/]*\.js)$/i.test(name)
      && !/(checkout|payment|auth|admin|login|order)/i.test(name)) return 2
  return 3
}
function image(){
  return execFileSync('docker',['image','inspect','xiuhua-phase1:qa','--format','{{.Id}}'],{encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim()
}
function run(){
  for(const arg of args) assert(['--full','--commercial','--plan','--negative-control','--module'].includes(arg),'unknown option')
  fs.mkdirSync(dir,{recursive:true})
  const now=snapshot()
  let prev
  try { prev=JSON.parse(fs.readFileSync(state,'utf8')) } catch {}
  const valid=prev?.version===1 && prev.files && prev.build && prev.image
  const diff=changes(valid?prev.files:{},now)
  let level=args.includes('--commercial')?4:(!valid||process.env.CI||args.includes('--full'))?3:args.includes('--module')?2:1
  for(const name of diff) level=Math.max(level,risk(name))
  if(Object.keys(now).some(n=>risk(n)===4)) level=4
  const overlay=valid?changes(prev.build,now).filter(n=>!n.endsWith('.md')):[]
  if(level===2){
    try {
      if(image()!==prev.image || overlay.some(n=>!now[n] || risk(n)>2 || !n.startsWith('src/main/webapp/'))) level=3
    } catch {level=3}
  }
  console.log('L'+level+' | '+diff.length+' changed | '+['','static','static + isolated UI/cart','full regression','full + commercial preflight'][level])
  if(args.includes('--plan')) return
  const log=dir+'/'+new Date().toISOString().replaceAll(':','-')+'-'+randomUUID().slice(0,8)+'.log'
  const fd=fs.openSync(log,'wx',0o600)
  let result
  try {
    result=spawnSync(process.execPath,['qa/suite.cjs',String(level),...args],{
      input:JSON.stringify({diff,overlay}),stdio:['pipe',fd,fd],timeout:1200000
    })
  } finally {fs.closeSync(fd)}
  const output='L'+level+' changed='+diff.length+' exit='+result.status+'\n'+fs.readFileSync(log,'utf8').replace(/\x1b\[[0-9;]*m/g,'')
    .replace(/((?:password|authorization|token|secret|api[_-]?key)["']?\s*[:=]\s*).*/ig,'$1[redacted]')
  fs.writeFileSync(log,output)
  const logs=fs.readdirSync(dir).filter(n=>/^\d{4}-.*\.log$/.test(n)).sort()
  for(const n of logs.slice(0,-20)) fs.unlinkSync(dir+'/'+n)
  console.log('Log: '+log)
  const lines=output.trim().split(/\r?\n/)
  if(result.status!==0){
    console.error(lines.slice(-5).map(s=>s.slice(0,180)).join('\n'))
    throw Error(result.error?.message||'suite failed')
  }
  assert.deepEqual(changes(now,snapshot()),[],'files changed during test; rerun')
  const next={version:1,files:now,build:level>=3?now:prev.build,image:level>=3?image():prev.image}
  fs.writeFileSync(state,JSON.stringify(next))
  console.log('PASS L'+level+(output.includes('KNOWN FAIL DB01')?' | DB01 remains open':''))
}
try{run()}catch(e){console.error('FAIL '+e.message.slice(0,240));process.exitCode=1}
