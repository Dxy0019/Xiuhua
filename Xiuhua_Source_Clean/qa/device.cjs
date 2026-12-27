const assert = require('node:assert/strict')

// Reuse the throwaway Chrome profile from browser.cjs. No additional navigation.
module.exports = async function checkViewports({send, js, until, lang}) {
  const widths = [320,360,375,390,414,430,768,1024,1440,1920]
  const resize = async (width,height=width===375 ? 667 : width<=760 ? 844 : 1080) => {
    await send('Emulation.setDeviceMetricsOverride', {
      width, height, deviceScaleFactor: 1, mobile: width <= 760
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
      await js("window.scrollTo({top:0,behavior:'instant'}); true")
      await until("window.scrollY===0")
      const metrics = await js(`(() => {
        const grid=document.getElementById('menuList')
        const cards=[...grid.querySelectorAll('.dish-card:not([hidden])')]
        const dock=document.querySelector('.mobile-dock').getBoundingClientRect()
        const fold=Math.min(dock.top||innerHeight,innerWidth>760?768:innerHeight)
        const inside = el => {
          const box = el.getBoundingClientRect()
          return box.width > 0 && box.left >= -1 && box.right <= innerWidth+1
        }
        const hit = selector => {
          const el = cards[0].querySelector(selector), box=el.getBoundingClientRect()
          return el.contains(document.elementFromPoint(box.left+box.width/2,box.top+box.height/2))
        }
        return {
          tappable:hit('.dish-favorite') && hit('.cart-round') && hit('.dish-photo'),
          photos:cards.every(card=>{
            const photo=card.querySelector('.dish-photo')
            const box=photo.getBoundingClientRect()
            return inside(photo) && box.height>60 && box.bottom<=card.querySelector('.dish-name').getBoundingClientRect().top &&
              (photo.querySelector('img') || getComputedStyle(photo.querySelector('.dish-placeholder')).visibility==='visible')
          }),
          ready: ['.dish-name','.dish-price','.cart-round'].every(selector=>{
            const el=cards[0].querySelector(selector)
            return inside(el) && el.getBoundingClientRect().bottom<=fold
          }),
          overflow: document.documentElement.scrollWidth-document.documentElement.clientWidth,
          visible: cards.length>0 && cards.every(inside),
          sections: grid.querySelectorAll('.menu-category-heading').length,
          columns: getComputedStyle(grid).gridTemplateColumns.split(' ').length,
          dock: [...document.querySelectorAll('.mobile-dock > *')].filter(inside).length
        }
      })()`)
      const context=lang+' '+width+'px '+JSON.stringify(metrics)
      if(process.env.XH_QA_PREVIEW==='1' && [320,375,390,768,1024,1440].includes(width)){
        if (width>760) await js("Promise.all([...document.querySelectorAll('.menu-specials img')].map(img=>img.decode())).then(()=>true)")
        const image=await send('Page.captureScreenshot',{format:'png'})
        require('node:fs').writeFileSync('data/qa/menu-'+lang+'-'+width+'.png',Buffer.from(image.data,'base64'))
      }
      assert(metrics.overflow<=1 && metrics.visible, 'menu width '+context)
      assert(metrics.ready && metrics.tappable && metrics.photos && metrics.sections>=7,'menu first screen '+context)
      if(width<=760){
        assert(metrics.columns===2 && metrics.dock===4,'mobile layout '+context)
        assert(await js(`(() => {
          const slides=[...document.querySelectorAll('.mobile-special:not([aria-hidden])')]
          const desktop=[...document.querySelectorAll('.special-slide')]
          return slides.length===3 && slides.every((slide,i)=>{
            const box=slide.getBoundingClientRect()
            return slide.textContent===desktop[i].textContent &&
              slide.querySelector('img').src===desktop[i].querySelector('img').src &&
              [...slide.querySelectorAll('strong,span')].every(child=>{
                const rect=child.getBoundingClientRect()
                return !rect.width || (rect.top>=box.top && rect.bottom<=box.bottom &&
                  rect.left>=box.left && rect.right<=box.right && child.scrollWidth<=child.clientWidth+1)
              })
          })
        })()`),'mobile banners match desktop and fit '+context)
        if (width===390) await checkMobileBanners({send,js,until,lang})
      }else{
        assert(metrics.columns===3 && metrics.dock===0,'desktop layout '+context)
        assert(await js(`[...document.querySelectorAll('.special-slide')].every(slide=>{
          const box=slide.getBoundingClientRect()
          return box.width>0 && [...slide.querySelectorAll('strong,span')].every(child=>{
            const rect=child.getBoundingClientRect()
            return rect.top>=box.top && rect.bottom<=box.bottom && rect.left>=box.left && rect.right<=box.right
          })
        })`),'carousel content fits '+context)
      }
      if ([390,768,1440].includes(width)) {
        if (width!==768) {
          const dish = 'document.querySelector(\'.dish-card[data-chinese="大盘鸡"]\')'
          await js("[...document.querySelectorAll('#categoryFilters button')].find(button=>button.dataset.category==="+dish+".dataset.categoryId).click();true")
          await until('dish with a matching photo',dish+'.querySelector("img.loaded")?.naturalWidth>0')
          if (process.env.XH_QA_PREVIEW==='1') {
            await js("new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))")
            const shot=await send('Page.captureScreenshot',{format:'png'})
            require('node:fs').writeFileSync('data/qa/menu-photo-'+lang+'-'+width+'.png',Buffer.from(shot.data,'base64'))
          }
        }
        await js("document.querySelectorAll('#categoryFilters button')[3].click();true")
        await until(`(() => {
          const title = document.querySelectorAll('.menu-category-heading')[2].getBoundingClientRect()
          const header = document.querySelector('#siteHeader').getBoundingClientRect()
          const rail = document.querySelector('#categoryRail').getBoundingClientRect()
          const edge = innerWidth<=1050 ? rail.bottom : header.bottom
          return title.top >= edge-1 && title.top <= edge+35 &&
            document.querySelectorAll('#categoryFilters button')[3].getAttribute('aria-pressed')==='true'
        })()`)
        await js("document.getElementById('dishSearch').value='锅包肉';document.getElementById('dishSearch').dispatchEvent(new Event('input'));true")
        await until("document.querySelectorAll('.dish-card:not([hidden])').length===1 && document.querySelectorAll('.menu-category-heading:not([hidden])').length===1")
        await js("document.getElementById('dishSearch').value='';document.getElementById('dishSearch').dispatchEvent(new Event('input'));true")
        await until("document.querySelectorAll('.menu-category-heading:not([hidden])').length>=7")
        if (width===1440) {
          await js("document.querySelector('.special-next').click();true")
          assert(await js("!document.querySelector('.special-slide:nth-child(2)').inert && !document.querySelector('.special-strip').getAnimations().length"),'reduced motion switch')
          await js("document.querySelector('.special-prev').click();document.querySelector('.special-slide:not([inert])').click();true")
          await until("document.querySelector('#dishDialog[open] #dialogImage img')?.naturalWidth>0")
          await js("document.getElementById('dialogClose').click();true")
        }
      }
    }
    await checkLastCategory({resize,js,lang})
    await js("window.scrollTo({top:0,behavior:'instant'});true")
    await resize(1440)
    await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion', value:'no-preference'}]})
    await checkSpecials({send,js,until,key,lang,resize})
    await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion', value:'reduce'}]})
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

async function checkLastCategory({resize,js,lang}) {
  const settle = () => js("new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))")
  const search = async value => {
    await js(`(() => {
      const field=document.getElementById('dishSearch')
      field.value=${JSON.stringify(value)}
      field.dispatchEvent(new Event('input'))
    })()`)
    await settle()
  }
  for(const [width,height,query] of [[390,844,''],[768,1024,''],[1051,900,''],[1440,960,''],[1440,2000,''],[1440,2000,'肉']]){
    await resize(width,height)
    await search(query)
    await js("[...document.querySelectorAll('#categoryFilters button:not([hidden])')].at(-1).click();true")
    await settle()
    const result=await js(`(() => {
      const box = selector=>document.querySelector(selector).getBoundingClientRect()
      const buttons=[...document.querySelectorAll('#categoryFilters button:not([hidden])')]
      const last=buttons.at(-1)
      const titles=[...document.querySelectorAll('.menu-category-heading:not([hidden])')]
      const title=titles.at(-1)
      const header=box('#siteHeader').bottom
      const edge=innerWidth<=1050 ? box('#categoryRail').bottom : header
      return {
        aligned:title.getBoundingClientRect().top-edge,
        visible:title.getBoundingClientRect().top<innerHeight,
        end:innerHeight+scrollY>=document.documentElement.scrollHeight-2,
        sidebar:box('.menu-tools').top-header,
        selected:buttons.length===titles.length+1 && last.textContent===title.textContent &&
          last.getAttribute('aria-pressed')==='true' && document.querySelectorAll('#categoryFilters [aria-pressed=true]').length===1,
        filtered:titles.length<document.querySelectorAll('.menu-category-heading').length
      }
    })()`)
    const context=lang+' '+width+'x'+height+' '+query+' '+JSON.stringify(result)
    assert(result.selected && result.visible && result.aligned>=-1 && (result.aligned<=35 || result.end),'last group '+context)
    if(width>1050) assert(result.sidebar>=-1 && result.sidebar<=32,'sticky menu '+context)
    if(query) assert(result.filtered,'search did not narrow categories '+context)
    await js("window.scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'});true")
    await settle()
    assert(await js("[...document.querySelectorAll('#categoryFilters button:not([hidden])')].at(-1).getAttribute('aria-pressed')==='true'"),'page end '+context)
  }
  await search('xh-no-dish-421')
  assert(await js("document.querySelector('#categoryFilters button[aria-pressed=true]').dataset.category==='' && !document.getElementById('emptyResults').hidden"),'empty categories '+lang)
  await search('')
  console.log('PASS Chrome '+lang+' last category, sticky sidebar, tall viewport, filtered and empty menu')
}

async function checkMobileBanners({send,js,until,lang}) {
  const rail="document.querySelector('.mobile-photo-rail')"
  const box=await js(`(() => {
    const r=${rail}.getBoundingClientRect()
    return {x:r.x,y:r.y+r.height/2,width:r.width}
  })()`)
  const touch=(type,x)=>send('Input.dispatchTouchEvent',{type,
    touchPoints:type==='touchEnd'?[]:[{x:box.x+x*box.width,y:box.y}]})
  const aligned=index=>until('mobile slide '+index,`(() => {
    const item=${rail}.querySelectorAll(':scope > :not([aria-hidden])')[${index}]
    return Math.abs(item.getBoundingClientRect().left-${box.x})<1 && (item.querySelector('img')||item).naturalWidth>0
      && document.querySelector('.mobile-photo-dots').children[${index}].classList.contains('is-active')
  })()`)
  await aligned(0)
  await send('Emulation.setTouchEmulationEnabled',{enabled:true})
  try {
    await touch('touchStart',.85)
    for (const x of [.78,.62,.48,.32,.15]) await touch('touchMove',x)
    await touch('touchEnd')
    await aligned(1)
    assert(!await js("document.getElementById('dishDialog').open"),'swipe should not open dish')
    for (const index of [1,2,3]) {
      if (index>1) await js(`${rail}.scrollBy({left:${rail}.clientWidth,behavior:'instant'})`)
      await aligned(index)
      if (process.env.XH_QA_PREVIEW==='1') {
        const shot=await send('Page.captureScreenshot',{format:'png'})
        require('node:fs').writeFileSync('data/qa/mobile-banner-'+lang+'-'+index+'.png',Buffer.from(shot.data,'base64'))
      }
    }
    await touch('touchStart',.32)
    await touch('touchEnd')
    await until(`document.querySelector('#dishDialog[open] #dialogTitle')?.textContent.includes(
      document.querySelectorAll('.mobile-special:not([aria-hidden]) strong')[2].textContent)`)
    await js("document.getElementById('dialogClose').click();true")
    await js(`${rail}.scrollBy({left:${rail}.clientWidth,behavior:'instant'})`)
    await aligned(0)
    console.log('PASS mobile '+lang+' touch swipe, tap for details and return to poster')
  } finally {
    await send('Emulation.setTouchEmulationEnabled',{enabled:false})
  }
}

// Exercise the carousel through browser input, including a real mouse drag rather than .click().
async function checkSpecials({send,js,until,key,lang,resize}) {
  const box=await js(`(() => {
    const rect=document.querySelector('.special-window').getBoundingClientRect()
    return {x:Math.round(rect.left+rect.width*.7),y:Math.round(rect.top+rect.height/2),
      width:rect.width,menuY:document.querySelector('.menu-category-heading').getBoundingClientRect().top}
  })()`)
  const active=index=>until('desktop slide '+index+' aligned without moving the menu',`(() => {
    const slides=[...document.querySelectorAll('.special-slide')]
    const frame=document.querySelector('.special-window').getBoundingClientRect()
    const item=slides[${index}], bounds=item.getBoundingClientRect()
    const dots=document.querySelector('.special-dots')
    return slides.length===3 && !item.inert && item.querySelector('img').naturalWidth>0 &&
      dots.children.length===slides.length && dots.children[${index}].classList.contains('is-active') &&
      Math.abs(frame.left-bounds.left)<.5 && Math.abs(frame.right-bounds.right)<.5 &&
      slides.every(other=>other===item || (other.inert && (other.getBoundingClientRect().right<=frame.left+.5 ||
        other.getBoundingClientRect().left>=frame.right-.5))) &&
      document.querySelector('.menu-category-heading').getBoundingClientRect().top===${box.menuY} &&
      !document.querySelector('#dishDialog[open]') && !document.querySelector('.special-strip').getAnimations().length
  })()`)
  await active(0)
  const mouse=(type,dx=0)=>send('Input.dispatchMouseEvent',{type, x:Math.round(box.x+dx*box.width),y:box.y,
    button:'left',buttons:type==='mouseReleased'?0:1,clickCount:type==='mouseMoved'?0:1})
  await mouse('mousePressed')
  for(const dx of [-.03,-.12,-.21,-.35]) await mouse('mouseMoved',dx)
  assert(await js(`Math.abs(document.querySelector('.special-slide').getBoundingClientRect().left-
    document.querySelector('.special-window').getBoundingClientRect().left+${box.width*.35})<2`),'slide follows pointer')
  await mouse('mouseReleased',-.35)
  await active(1)
  await until("document.querySelector('.special-dots').classList.contains('is-visible')")
  if(process.env.XH_QA_PREVIEW==='1'){
    const shot=await send('Page.captureScreenshot',{format:'png'})
    require('node:fs').writeFileSync('data/qa/menu-slide-'+lang+'-1440.png',Buffer.from(shot.data,'base64'))
  }
  await until("getComputedStyle(document.querySelector('.special-dots')).opacity==='0'")
  await mouse('mousePressed')
  await mouse('mouseReleased')
  await until("document.querySelector('#dishDialog[open] #dialogTitle')?.textContent.includes(document.querySelector('.special-slide:not([inert]) strong').textContent)")
  await js("document.getElementById('dialogClose').click();true")
  await send('Input.dispatchMouseEvent',{type:'mouseWheel',x:box.x,y:box.y,deltaX:90,deltaY:0})
  await active(2)
  // Sample the wrap transition, requiring intermediate positions and a stable menu below.
  const positions=await js(`new Promise(resolve=>{
    const current=document.querySelector('.special-slide:not([inert])')
    const samples=[]
    document.querySelector('.special-next').click()
    function sample(){
      samples.push(current.getBoundingClientRect().left)
      if(!document.querySelector('.special-strip').getAnimations().length)return resolve(samples)
      requestAnimationFrame(sample)
    }
    sample()
  })`)
  assert(positions.length>3 && positions.every((x,i)=>!i || x<=positions[i-1]+.5),'continuous forward motion')
  await active(0)
  await js("document.querySelector('.special-prev').focus();true")
  await key('ArrowLeft',37)
  await active(2)
  await js("document.querySelector('.special-next').click();true")
  await active(0)
  await mouse('mousePressed')
  await send('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',buttons:0,clickCount:1,x:box.x,y:box.y+160})
  await active(0)
  // Freeze between slides, then grab the original dish and pull it back.
  const progress=await js(`(() => {
    const strip=document.querySelector('.special-strip')
    document.querySelector('.special-next').click()
    const animation=strip.getAnimations()[0]
    animation.pause()
    animation.currentTime=100
    return -new DOMMatrixReadOnly(getComputedStyle(strip).transform).m41 / strip.getBoundingClientRect().width
  })()`)
  assert(progress>.15 && progress<.75,'partial slide is interruptible')
  await mouse('mousePressed',-.5)
  await mouse('mouseMoved',progress-.5)
  await mouse('mouseReleased',progress-.5)
  await active(0)
  await mouse('mousePressed')
  await mouse('mouseMoved',-.2)
  await resize(760)
  await mouse('mouseReleased',-.2)
  await resize(1440)
  await active(0)
  await js("document.querySelector('.special-prev').click();true")
  await active(2)
  console.log('PASS desktop carousel '+lang+' drag, dish click, wheel, arrows, both wraps, dots, stable menu, '+positions.length+' animation samples')
}
