const assert = require('node:assert/strict')

// Reuse the throwaway Chrome profile from browser.cjs. No additional navigation.
module.exports = async function checkViewports({send, js, until, lang}) {
  const widths = [320,360,375,390,414,430,768,1024,1440,1920]
  const resize = async width => {
    await send('Emulation.setDeviceMetricsOverride', {
      width, height: width <= 760 ? 844 : 1080, deviceScaleFactor: 1, mobile: width <= 760
    })
    await until('window.innerWidth === '+width)
    await js('document.fonts.ready.then(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true)))))')
  }
  const key = async (name, code) => {
    const event={key:name, code:name, windowsVirtualKeyCode:code}
    await send('Input.dispatchKeyEvent',{type:'keyDown', ...event, text:name==='Enter'?'\r':''})
    await send('Input.dispatchKeyEvent',{type:'keyUp', ...event})
  }

  await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion', value:'reduce'}]})
  try {
    for (const width of widths) {
      await resize(width)
      const metrics = await js(`(() => {
        const grid=document.getElementById('menuList')
        const cards=[...grid.querySelectorAll('.dish-card:not([hidden])')]
        const inside = el => {
          const box = el.getBoundingClientRect()
          return box.width > 0 && box.left >= -1 && box.right <= innerWidth+1
        }
        return {
          overflow: document.documentElement.scrollWidth-document.documentElement.clientWidth,
          visible: cards.length>0 && cards.every(inside),
          sections: grid.querySelectorAll('.menu-category-heading').length,
          columns: getComputedStyle(grid).gridTemplateColumns.split(' ').length,
          dock: [...document.querySelectorAll('.mobile-dock > *')].filter(inside).length
        }
      })()`)
      const context=lang+' '+width+'px '+JSON.stringify(metrics)
      assert(metrics.overflow<=1 && metrics.visible, 'menu width '+context)
      if(width<=760){
        assert(metrics.sections>=7 && metrics.columns===2 && metrics.dock===4,'mobile layout '+context)
      }else{
        assert(metrics.sections===0 && metrics.dock===0,'desktop layout '+context)
      }
    }
    await resize(390)
    await js("document.querySelector('.mobile-menu-toggle').focus();true")
    await key('Enter',13)
    await until("document.getElementById('mainNav').classList.contains('open')")
    await key('Escape',27)
    await until("!document.getElementById('mainNav').classList.contains('open') && document.activeElement.matches('.mobile-menu-toggle')")
    console.log('PASS Chrome '+lang+' '+widths.join('/')+'px menu bounds, dock, navigation keyboard, reduced motion preference')
  } finally {
    await send('Emulation.setEmulatedMedia',{features:[]})
  }
}
