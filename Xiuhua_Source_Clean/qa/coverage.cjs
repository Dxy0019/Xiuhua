'use strict'
const {execFileSync} = require('node:child_process')
const assert = require('node:assert/strict')
const image='xiuhua-phase1:coverage'
const binary=(args,input)=>execFileSync('docker',args,{
  input,maxBuffer:16000000,timeout:120000,stdio:['pipe','pipe','inherit']
})

module.exports=function coverage(project,docker,compose) {
  assert.match(project,/^xhqa[0-9a-f]{12}$/)
  execFileSync('docker',['build','--target','coverage','-t',image,'.'],{stdio:'inherit'})
  docker(compose('create','--no-build','--pull','never','web'))
  const container=docker(compose('ps','-a','-q','web'))
  assert.match(container,/^[0-9a-f]{12,64}$/)
  assert.equal(docker(['inspect','--format','{{index .Config.Labels "com.docker.compose.project"}}',container]),project)
  const run=['run','--rm','--network','none','--entrypoint']
  const agent=binary([...run,'tar',image,'-C','/coverage','-cf','-','agent.jar'])
  binary(['cp','-',container+':/tmp/'],agent)
  return ()=>{
    docker(compose('stop','-t','40','web'))
    const report=binary(['cp',container+':/tmp/xiuhua-qa.exec','-'])
    const results=binary([...run,'sh','-i',image,'-ec',
        "tar -xf - -C /tmp; java -cp '/coverage:/coverage/*' Coverage"],report)
    fsWrite(results)
  }
}

function fsWrite(results) {
  const text=results.toString('utf8')
  assert.match(text,/QA combined line coverage/)
  console.log(text.trim())
  require('node:fs').writeFileSync('data/qa/coverage.txt',text)
}
