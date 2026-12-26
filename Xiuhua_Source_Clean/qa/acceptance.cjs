const assert = require('node:assert/strict')
const fs = require('node:fs')
const { createHash } = require('node:crypto')
const path = require('node:path')
const { performance } = require('node:perf_hooks')

// Fail closed before any restore operation, even if a caller passes the wrong base.
function verifyTarget({base, docker, compose, project}) {
  assert.match(project,/^xhqa[0-9a-f]{12}$/)
  const port = docker(compose('port','web','8080'))
  assert.match(port,/^127\.0\.0\.1:[1-9]\d+$/)
  assert.equal(base,'http://'+port+'/xiuhua/')
  const images={}
  for(const service of ['database','web']) {
    const id = docker(compose('ps','-q',service))
    assert.match(id,/^[a-f0-9]{64}$/)
    const details = docker(['inspect','--format',
      '{{index .Config.Labels "com.docker.compose.project"}} {{.Image}} {{json .Mounts}}',id])
    assert(details.startsWith(project+' '))
    const metadata = details.slice(project.length+1)
    images[service] = metadata.split(' ',1)[0]
    assert.match(images[service],/^sha256:[0-9a-f]{64}$/)
    const mounts = JSON.parse(metadata.slice(images[service].length+1))
    if(service==='database') {
      assert(mounts.some(m=>m.Destination==='/var/lib/mysql' && m.Type==='tmpfs'))
      assert(mounts.every(m=>m.Type==='tmpfs'||(!m.RW && m.Destination.startsWith('/docker-entrypoint-initdb.d/'))))
    } else {
      assert(mounts.some(m=>m.Destination==='/var/lib/xiuhua-media' && m.Name===project+'_qa_media'))
      assert(mounts.every(m=>m.Type==='volume' && m.Name.startsWith(project+'_')))
    }
  }
  return images
}

function manifest(images){
  const files=['compose.yaml','compose.qa.yaml','Dockerfile','db/jspmh50w9.example.sql']
  for(const name of fs.readdirSync('db/migrations').sort()){
    if(name.endsWith('.sql')) files.push('db/migrations/'+name)
  }
  const digest=createHash('sha256')
  for(const name of files){
    digest.update(name+'\0')
    digest.update(createHash('sha256').update(fs.readFileSync(name)).digest())
  }
  return {images,setupSha256:digest.digest('hex')}
}

function alarms(metrics) {
  const events=[]
  if(!metrics.recovered) events.push('RESTORE_FAILED')
  if(metrics.errors>0) events.push('MENU_ERRORS')
  if(metrics.p95>500) events.push('MENU_SLOW')
  return events
}

async function sample(base,concurrency=1) {
  const elapsed=[]
  let errors=0
  async function probe() {
    const start=performance.now()
    try {
      const response=await fetch(base+'menu/list?page=1&limit=10',{
        redirect:'error', signal:AbortSignal.timeout(3000)
      })
      const body=await response.json()
      if(!response.ok || body.code!==0 || !Array.isArray(body.data?.list) || !body.data.list.length) errors++
    } catch { errors++ }
    elapsed.push(performance.now()-start)
  }
  for(let i=0;i<20 && errors<3;i+=concurrency) {
    await Promise.all(Array.from({length:concurrency},probe))
  }
  elapsed.sort((a,b)=>a-b)
  return {
    requests:elapsed.length, concurrency, errors,
    p95:Math.ceil(elapsed[Math.ceil(0.95*elapsed.length)-1])
  }
}

async function acceptance(ctx) {
  const {base, docker, compose, project}=ctx
  const images=verifyTarget(ctx)
  const emit=(event, info)=>console.log(JSON.stringify({event,run:project,...info}))
  emit('qa_candidate',manifest(images))
  const restore=(service,file)=>{
    const script=fs.readFileSync(path.join(__dirname,file),'utf8').replaceAll('\r\n','\n')
    return docker(compose('exec','-T',service,'sh','-s','--',project),script)
  }
  const metrics={recovered:false}
  try {
    const started=performance.now()
    const counts=restore('database','restore-data.sh').split(/\s+/).map(Number)
    assert(counts.length===2 && counts.every(n=>Number.isSafeInteger(n) && n>0),'restore table/order counts')
    metrics.tables=counts[0]
    metrics.orders=counts[1]
    metrics.files=Number(restore('web','restore-media.sh'))
    assert(Number.isSafeInteger(metrics.files) && metrics.files>0,'restore media count')
    metrics.drillMs=Math.ceil(performance.now()-started)
    metrics.recovered=true
    Object.assign(metrics,await sample(base))
    emit('qa_recovery_and_menu',metrics)
    assert.equal(metrics.errors,0,'menu probe errors')
    const concurrent=await sample(base,4)
    emit('qa_menu_concurrent',concurrent)
    for (const code of alarms({...concurrent,recovered:true})) emit('qa_alert',{code,concurrency:4})
    assert.equal(concurrent.errors,0,'concurrent menu probe errors')
  } finally {
    for(const code of alarms(metrics)) emit('qa_alert',{code})
  }
  console.log('PASS isolated SQL and media round trip, local menu probe')
}

module.exports=acceptance
module.exports.alarms=alarms
