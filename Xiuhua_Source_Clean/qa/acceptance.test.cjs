const assert = require('node:assert/strict')
const test = require('node:test')
const acceptance = require('./acceptance.cjs')
const { alarms } = acceptance

test('synthetic alerts distinguish failures and 500 ms baseline',()=>{
  assert.deepEqual(alarms({recovered:true,errors:0,p95:500}),[])
  assert.deepEqual(alarms({recovered:false}),['RESTORE_FAILED'])
  assert.deepEqual(alarms({recovered:true,errors:1,p95:501}),['MENU_ERRORS','MENU_SLOW'])
})

test('ordinary development and legacy project names never reach Docker',async()=>{
  for(const project of ['xiuhua','xiuhua_source_clean','xhqa']) {
    let calls=0
    await assert.rejects(acceptance({project,compose:()=>[],docker:()=>{calls++}}),assert.AssertionError)
    assert.equal(calls,0)
  }
})

test('reject non-QA host ports and persistent or foreign mounts before running shell scripts',async()=>{
  const project='xhqa0123456789ab'
  const validPort='127.0.0.1:39120'
  const base='http://'+validPort+'/xiuhua/'
  for(const scenario of ['port','persistent','foreign']) {
    const commands=[]
    const docker=args=>{
      commands.push(args[0])
      if(args[0]==='port')return scenario==='port'?'127.0.0.1:18096':validPort
      if(args[0]==='ps')return (args[2]==='database'?'a':'b').repeat(64)
      const db=args.at(-1).startsWith('a')
      const mount=db?{Type:scenario==='persistent'?'volume':'tmpfs',Destination:'/var/lib/mysql'}:
        {Type:'volume',Name:'foreign_qa_media',Destination:'/var/lib/xiuhua-media'}
      return project+' sha256:'+'1'.repeat(64)+' '+JSON.stringify([mount])
    }
    await assert.rejects(acceptance({project,base,docker,compose:(...a)=>a}),assert.AssertionError)
    assert(!commands.includes('exec'))
  }
})
