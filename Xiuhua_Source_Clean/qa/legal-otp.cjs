'use strict'
const assert = require('node:assert/strict')
const {setTimeout:wait} = require('node:timers/promises')
// Only an additional loopback web process on the checked QA network. The main
// regression container keeps test OTP disabled and must reject its sessions.
module.exports = async function checkTestSignIn({base,sql,docker,compose,project}) {
  assert.match(project,/^xhqa[0-9a-f]{12}$/)
  const name=project+'-legal-otp'
  const config=JSON.parse(docker(compose('config','--format','json')))
  assert.equal(config.services.web.environment.XIUHUA_ENV,'qa')
  assert.equal(config.services.web.environment.XIUHUA_OTP_TEST_ONLY,'false')
  docker(compose('run','--rm','--detach','--no-deps','--name',name,'-p','127.0.0.1::8080',
    '-e','XIUHUA_OTP_TEST_ONLY=true','-e','CATALINA_OPTS=','web'))
  try {
    const port=docker(['port',name,'8080/tcp'])
    assert.match(port,/^127\.0\.0\.1:[1-9]\d+$/)
    const local='http://'+port+'/xiuhua/'
    const path='front/pages/login/phone-test.jsp'
    assert.equal((await fetch(base+path)).status,404)
    for(let i=0;i<60;i++){
      if(await fetch(local+path).then(r=>r.ok).catch(()=>false)) break
      await wait(1000)
    }
    const request=async (action,data)=> (await fetch(local+'phone-test/'+action,{
      method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),signal:AbortSignal.timeout(10000)
    })).json()
    const phone='+70000000002'
    assert.equal((await request('send',{phone})).code,400)
    const terms=require('./legal.cjs').terms
    const challenge=await request('send',{phone,...terms})
    assert.equal(challenge.code,0)
    const payload={phone,challengeId:challenge.challengeId,code:challenge.testCode}
    assert.equal((await request('verify',payload)).code,400)
    const login=await request('verify',{...payload,...terms})
    assert.equal(login.code,0)
    const headers={Token:login.token}
    assert.equal((await fetch(local+'legal/preferences',{headers})).status,200)
    assert.equal((await fetch(base+'legal/preferences',{headers})).status,401)
    assert.equal((await request('verify',{...payload,...terms})).code,400)
    await require('./chrome.cjs')(async ({js,send,until,click})=>{
      await send('Page.navigate',{url:local+path})
      // The form exists before the deferred scripts finish translating its labels.
      await until("document.readyState==='complete' && document.querySelector('#account-terms:not(:checked)')")
      assert.equal(await js("document.querySelector('#terms-link').textContent.trim()"),'пользовательское соглашение')
      assert.equal(await js("document.querySelector('.xh-policy').textContent.trim()"),'Политика обработки персональных данных')
      await click('[data-cookie-choice="necessary"]')
      await click('#sendCode')
      await until("document.querySelector('#authMessage')?.textContent && document.querySelector('#codeBlock').hidden")
      await click('#account-terms')
      await click('#sendCode')
      await until("!document.querySelector('#codeBlock').hidden && document.querySelector('#testCode').textContent")
      await js("document.querySelector('#code').value=document.querySelector('#testCode').textContent.slice(-6);true")
      await click('#verifyCode')
      await until("location.pathname.endsWith('/front/index.jsp') && !!localStorage.getItem('Token')")
    })
    assert.equal(sql("SELECT COUNT(*) FROM xiuhua_legal_events e JOIN customers c ON c.id=e.user_id "+
      "WHERE c.gerenzhanghao IN ('otp_test_70000000001','otp_test_70000000002') AND e.document_code='terms'"),'2')
    console.log('PASS isolated OTP: send, verify, browser login, terms, replay and normal service rejection')
  } finally {
    docker(['stop','-t','10',name])
  }
}
