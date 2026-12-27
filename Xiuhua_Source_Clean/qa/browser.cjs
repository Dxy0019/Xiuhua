const assert=require('node:assert/strict')
module.exports=async function(base,level=2,customer){
  await require('./chrome.cjs')(async ({js,send,wait,until,click})=>{
    await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true})
    await send('Page.navigate',{url:base+'front/index.jsp'})
    await until("document.querySelectorAll('.menu-category-heading').length>=7")
    await until("document.querySelector('#xh-cookie-banner:not([hidden])')")
    if(process.env.XH_QA_PREVIEW==='1'){
      await until("document.querySelector('.mobile-photo-rail > img:not([aria-hidden])')?.naturalWidth>0")
      const image=await send('Page.captureScreenshot',{format:'png'})
      require('node:fs').writeFileSync('data/qa/menu-first-visit.png',Buffer.from(image.data,'base64'))
    }
    await click('[data-cookie-choice="necessary"]')
    const gallery = "document.querySelector('.mobile-photo-rail')"
    const dots = "document.querySelector('.mobile-photo-dots')"
    const photos = ['taste-of-china.jpg','intro-left.jpg','intro-right.jpg','feature.jpg']
    const slides = gallery+".querySelectorAll(':scope > :not([aria-hidden])')"
    assert.deepEqual(await js(`[...${slides}].map(s=>new URL((s.querySelector('img')||s).src).pathname.split('/').pop())`),photos)
    assert.equal(await js(`${dots}.children.length`),photos.length)
    const menuTop=await js("document.querySelector('#menu').getBoundingClientRect().top")
    async function checkSlide(index){
      await until(`(() => {
        const rail = ${gallery}, slide = ${slides}[${index}], img = slide.querySelector('img')||slide
        return img.naturalWidth > 0 && rail.clientWidth > 0 &&
          Math.abs(slide.getBoundingClientRect().left - rail.getBoundingClientRect().left) < 1 &&
          Math.abs(slide.getBoundingClientRect().right - rail.getBoundingClientRect().right) < 1 &&
          document.querySelector('#menu').getBoundingClientRect().top===${menuTop} &&
          ${dots}.children[${index}].classList.contains('is-active')
      })()`)
    }
    await checkSlide(0)
    for(const [step,index] of [[1,1],[1,2],[1,3],[1,0],[-1,3],[1,0]]){
      await js(`${gallery}.scrollBy({left:${step}*${gallery}.clientWidth,behavior:'instant'})`)
      await checkSlide(index)
    }
    await until(`getComputedStyle(${dots}).opacity==='0'`)
    console.log('PASS mobile poster and 3 dish banners, indicators, stable menu and both wraps')
    assert.equal(await js("getComputedStyle(document.querySelector('#menuList')).gridTemplateColumns.split(' ').length"),2)
    for(const lang of ['zh','ru']){
      await js("document.querySelector('[data-language="+lang+"]').click();true")
      await wait(550)
      await until("document.querySelector('.menu-category-heading').textContent.includes('"+(lang==='zh'?'凉菜':'Холодные')+"')")
      if(level>=3) await require('./device.cjs')({send,js,until,lang})
    }
    for(const value of ['true','false']){
      await js("document.querySelector('.dish-favorite').click();true")
      await until("document.querySelector('.dish-favorite').getAttribute('aria-pressed')==='"+value+"'")
    }
    console.log('PASS mobile sections, two columns, languages, favorites')
    if(level>=3) {
      // Throwaway profile and synthetic user from this same run. Never log the session.
      assert.match(base,/^http:\/\/127\.0\.0\.1:\d+\/xiuhua\/$/)
      const selection=[{goodid:customer.goodid,tablename:'xiaochixinxi',buynumber:7,price:1}]
      await js("localStorage.setItem('Token',"+JSON.stringify(customer.a)+");"+
        "localStorage.setItem('orderGoods',"+JSON.stringify(JSON.stringify(selection))+");true")
      await js("localStorage.setItem('userid','701');localStorage.setItem('sessionTable','yonghu');true")
      await send('Page.navigate',{url:base+'front/index.jsp?qa=cart'})
      const control='[data-goodid="'+customer.goodid+'"]'
      await until("location.search==='?qa=cart' && document.querySelector('"+control+" .cart-round:enabled')")
      // Lose the first successful response in this disposable browser only.
      await js(`(() => {
        const original = window.fetch
        window.fetch = async (...args) => {
          const response = await original(...args)
          if (response.ok && response.url.endsWith('/cart/save')) {
            window.fetch = original
            await response.text()
            window.cartReplyDropped = true
            throw new TypeError('Simulated lost cart response')
          }
          return response
        }
      })()`)
      await click(control+' .cart-round')
      await until("window.cartReplyDropped===true")
      await until("document.querySelector('"+control+" .cart-count')?.textContent==='1'")
      await click('.nav-cart')
      const ready="document.querySelector('#cartDrawer[open] #cartDrawerApp[aria-busy=false]')"
      for(const [count,sum,action] of [[1,'480','last'],[2,'960','first'],[1,'480','first']]){
        await until(ready+" && document.querySelector('.drawer-stepper output')?.textContent==='"+count+"'")
        assert.equal(await js("document.querySelector('#cartBadge:not([hidden])')?.textContent"),String(count))
        assert.equal(await js("document.querySelector('#cartCaption').textContent.replace(/\\s/g,'')"),sum+'₽')
        assert.equal(await js("document.querySelector('.drawer-footer strong').textContent.replace(/\\s/g,'')"),sum+'₽')
        assert.equal(await js("!!document.querySelector('.drawer-notice')"),false)
        await click('.drawer-stepper button:'+action+'-child')
      }
      await until(ready+" && document.querySelector('.drawer-empty')")
      assert(await js("document.querySelector('#cartBadge').hidden && document.querySelector('#cartCaption').textContent==='Корзина'"))
      console.log('PASS signed-in cart +/−, totals, no success notice and last removal')
      await send('Page.navigate',{url:base+'front/pages/order/confirm.jsp'})
      await until("location.pathname.endsWith('/confirm.jsp') && document.querySelector('.row.total') && "+
        "document.body.textContent.includes('Корзина пуста')")
      assert.equal(await js("document.querySelectorAll('.dish').length"),0)
      assert.equal(await js("localStorage.getItem('orderGoods')"),null)
      console.log('PASS lost cart response reconciled once and stale local checkout ignored')
      await send('Page.navigate',{url:base+'front/index.jsp?qa=checkout'})
      await until("location.search==='?qa=checkout' && document.querySelector('"+control+" .cart-round:enabled')")
      await click(control+' .cart-round')
      await until("document.querySelector('"+control+" .cart-count')?.textContent==='1'")
      await click('.nav-cart')
      await until(ready+" && document.querySelector('.drawer-checkout:enabled')")
      await click('.drawer-checkout')
      const total="document.querySelector('.row.total strong').textContent.trim()"
      await until(total+".startsWith('580,25')")
      await until("document.querySelector('#order-offer:not(:checked)') && document.querySelector('aside .primary:disabled')")
      await send('Network.enable')
      await send('Network.setBlockedURLs',{urls:['*://*.yandex.ru/*','*://yandex.ru/*']})
      await click('.address-link[aria-haspopup=dialog]')
      await until("document.querySelector('dialog[open] .locate:enabled')")
      assert.equal(await js("document.querySelectorAll('iframe').length"),0)
      await click('.locate')
      await until("document.querySelector('iframe')?.src.startsWith('https://yandex.ru/map-widget/')")
      await click('.locate')
      await until("!document.querySelector('iframe')")
      await click('dialog[open] .close')
      await click('#order-offer')
      await until("document.querySelector('aside .primary:enabled')")
      await js("document.querySelector('.switch button:last-child').click();true")
      await until(total+".startsWith('480 ')")
      await until("document.querySelector('#order-offer:not(:checked)') && document.querySelector('aside .primary:disabled')")
      await js("document.querySelector('.switch button:first-child').click();true")
      await until(total+".startsWith('580,25')")
      await send('Page.navigate',{url:base+'front/pages/account/hub.jsp?view=loyalty'})
      await until("document.querySelector('.membership b').textContent.trim().startsWith('0 ') && "+
        "document.querySelectorAll('.tiers article').length===5 && "+
        "document.querySelector('.tiers article:first-child').getAttribute('aria-current')==='true'")
      console.log('PASS signed-in quote, pickup switch, server prices and loyalty UI')
    }
  })
}
