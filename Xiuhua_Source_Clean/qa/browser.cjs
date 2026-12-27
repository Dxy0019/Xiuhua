const assert=require('node:assert/strict')
module.exports=async function(base,level=2,customer){
  await require('./chrome.cjs')(async ({js,send,wait,until,click})=>{
    await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true})
    await send('Page.navigate',{url:base+'front/index.jsp'})
    await until("document.querySelectorAll('.menu-category-heading').length>=7")
    const gallery = "document.querySelector('.mobile-photo-rail')"
    const dots = "document.querySelector('.mobile-photo-dots')"
    const photos = ['taste-of-china.jpg','hero.jpg','intro-left.jpg','intro-right.jpg','feature.jpg']
    assert.deepEqual(await js(`[...${gallery}.querySelectorAll('img:not([aria-hidden])')].map(img=>new URL(img.src).pathname.split('/').pop())`),photos)
    assert.equal(await js(`${dots}.children.length`),photos.length)
    async function checkSlide(index){
      await until(`(() => {
        const rail = ${gallery}, img = rail.querySelectorAll('img:not([aria-hidden])')[${index}]
        return img.naturalWidth > 0 && rail.clientWidth > 0 &&
          Math.abs(img.getBoundingClientRect().left - rail.getBoundingClientRect().left) < 1 &&
          ${dots}.children[${index}].classList.contains('is-active')
      })()`)
    }
    await checkSlide(0)
    for(const index of [1,2,3,4,0]){
      await js(`${gallery}.scrollBy({left:${gallery}.clientWidth,behavior:'instant'})`)
      await checkSlide(index)
    }
    console.log('PASS mobile gallery first image, original order, indicators and wraparound')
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
        assert.equal(await js("document.querySelector('.drawer-footer strong').textContent.replace(/\\s/g,'')"),sum+'₽')
        assert.equal(await js("!!document.querySelector('.drawer-notice')"),false)
        await click('.drawer-stepper button:'+action+'-child')
      }
      await until(ready+" && document.querySelector('.drawer-empty')")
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
      await js("document.querySelector('.switch button:last-child').click();true")
      await until(total+".startsWith('480 ')")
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
