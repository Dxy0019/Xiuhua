'use strict'
const assert = require('node:assert/strict')
module.exports = async function checkPrivacy({base,password,sql}) {
  assert.match(base,/^http:\/\/127\.0\.0\.1:\d+\/xiuhua\/$/)
  await require('./chrome.cjs')(async ({js,send,until,click}) => {
    const visit = async path => {
      const url = base+'front/'+path
      await send('Page.navigate',{url})
      await until('ready '+path,'location.href==='+JSON.stringify(url)+' && document.readyState==="complete"')
    }
    const viewport = width => send('Emulation.setDeviceMetricsOverride',{width,height:820,deviceScaleFactor:1,mobile:width<600})
    const capture = async name => {
      if(process.env.XH_QA_PREVIEW!=='1') return
      await js("document.fonts.ready.then(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true)))))")
      const image=await send('Page.captureScreenshot',{format:'png'})
      require('node:fs').writeFileSync('data/qa/'+name+'.png',Buffer.from(image.data,'base64'))
    }
    const read = "JSON.parse(localStorage.getItem('xh-cookie-choice'))"
    const verifyTerms = async language => {
      const zh=language==='zh'
      for (const width of [320,390]) {
        await viewport(width)
        assert(await js("document.fonts.ready.then(()=>document.querySelector('.auth-brand-words strong').getBoundingClientRect().right < document.querySelector('[data-switch-language]').getBoundingClientRect().left)"),'auth language overlap '+language+' '+width)
      }
      assert.equal(await js("document.querySelector('#terms-link').textContent.trim()"),
        zh?'账户使用条款':'пользовательское соглашение')
      assert.equal(await js("document.querySelector('.xh-policy').textContent.trim()"),
        zh?'个人数据处理政策':'Политика обработки персональных данных')
      assert.equal(await js("document.querySelector('#terms-link').search"),'?lang='+language)
    }
    await viewport(360)
    await visit('legal/index.html?lang=zh#privacy')
    await until("document.querySelector('#xh-cookie-banner:not([hidden])')")
    assert.equal(await js("XHCookies.allows('analytics') || XHCookies.allows('preferences')"),false)
    await capture('legal-mobile')
    await click('[data-cookie-choice="custom"]')
    await until("document.querySelector('#xh-cookie-dialog[open] [name=preferences]:not(:checked)')")
    await capture('cookie-options')
    await click('#xh-cookie-dialog [name=preferences]')
    await click('[data-cookie-choice="save"]')
    assert.deepEqual(await js('['+read+'.preferences,'+read+'.analytics,localStorage.getItem("xh-account-lang")]'),[true,false,'zh'])
    await click('[data-cookie-settings]')
    await click('#xh-cookie-dialog [name=preferences]')
    await click('[data-cookie-choice="save"]')
    assert.equal(await js("localStorage.getItem('xh-account-lang')"),null)
    await click('.languages a[lang=ru]')
    await until("document.documentElement.lang==='ru' && location.hash==='#privacy' && document.querySelector('#xh-cookie-banner[hidden]')")
    assert.equal(await js("document.querySelectorAll('.papers article').length"),10)
    for (const [lang,width] of [['ru',360],['zh',1280]]) {
      await viewport(width)
      await visit('legal/index.html?lang='+lang+'#company')
      for (const id of ['terms','offer','privacy','consent','cookies','delivery','payment','refund','loyalty','company']) {
        if(width<600) await js('document.querySelector("#documents").value='+JSON.stringify(id)+';document.querySelector("#documents").dispatchEvent(new Event("change"));true')
        else await click('.contents a[href="#'+id+'"]')
        await until('document '+id,"document.querySelector('article:not([hidden])')?.id==="+JSON.stringify(id))
        if(id==='privacy')await capture('privacy-'+lang)
        assert(await js("document.querySelector('article:not([hidden]) h2 ."+lang+"').offsetWidth>0 && document.documentElement.scrollWidth<=innerWidth+1"),'layout '+lang+' '+id)
      }
    }
    await viewport(390)
    await js("localStorage.removeItem('xh-cookie-choice');true")
    await visit('pages/login/login.jsp')
    await click('[data-cookie-choice="all"]')
    assert.equal(await js('XHCookies.allows("analytics")'),true)
    await verifyTerms('zh')
    await capture('terms-login')
    await visit('pages/yonghu/register.jsp')
    await verifyTerms('zh')
    assert(await js("!!document.querySelector('#account-terms:not(:checked)') && document.querySelector('#terms-link').hash==='#terms'"))
    await js(`document.querySelector('#gerenzhanghao').value='qaNew';
      document.querySelector('#xingming').value='QA New';
      document.querySelector('#shoujihaoma').value='+70000000017';
      document.querySelector('#mima').value=document.querySelector('#confirmPassword').value=${JSON.stringify(password)};true`)
    await click('#authSubmit')
    await until("document.querySelector('#authMessage')?.textContent && !document.querySelector('#account-terms').checked")
    await click('#account-terms')
    await click('#authSubmit')
    await until("location.pathname.endsWith('/login/login.jsp') && document.querySelector('#username').value==='qaNew'")
    await click('[data-switch-language]')
    await until("document.documentElement.lang==='ru' && document.readyState==='complete'")
    await verifyTerms('ru')
    if(process.env.XH_QA_PREVIEW==='1') await js("Promise.all(document.querySelector('.auth-main').getAnimations().map(a=>a.finished)).then(()=>true)")
    await capture('terms-ru')
    const fill='document.querySelector("#username").value="qaB";document.querySelector("#password").value='+JSON.stringify(password)+';true'
    await js(fill)
    await click('#authSubmit')
    await until("document.querySelector('#authMessage')?.textContent && !document.querySelector('#account-terms').checked")
    assert.equal(await js("localStorage.getItem('Token')"),null)
    await click('#account-terms')
    await click('#authSubmit')
    await until("location.pathname.endsWith('/front/index.jsp') && !!localStorage.getItem('Token')")
    await visit('pages/account/hub.jsp?view=privacy')
    await until("document.querySelector('#consent:enabled:not(:checked)')")
    await until("document.querySelector('aside [aria-current=page]').getBoundingClientRect().right<=innerWidth")
    await capture('privacy-account')
    await click('#consent')
    await until("document.querySelector('#consent:enabled:checked')")
    await visit('pages/account/hub.jsp?view=privacy&qa=reload')
    await until("document.querySelector('#consent:checked') && document.querySelector('#marketing:not(:checked)')")
    await click('#consent')
    await until("document.querySelector('#consent:enabled:not(:checked)')")
    assert.equal(sql("SELECT GROUP_CONCAT(accepted ORDER BY id) FROM xiuhua_legal_events WHERE user_id=702 AND document_code='consent'"),'1,0')
    // A second same-origin window triggers the real browser storage event.
    await js("document.body.appendChild(document.createElement('iframe')).contentWindow.localStorage.removeItem('Token');true")
    await until("location.pathname.endsWith('/login/login.jsp') && document.querySelector('#account-terms:not(:checked)')")
    console.log('PASS privacy UI: 10 sections in both languages, cookie opt-in and withdrawal, terms login, saved preferences and cross-window logout')
  })
}
