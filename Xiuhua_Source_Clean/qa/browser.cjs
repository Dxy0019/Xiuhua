const assert=require('node:assert/strict')
module.exports=async function(base,level=2,customer){
const {spawn}=require('child_process'),fs=require('fs'),os=require('os'),path=require('path')
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'xh-'))
const browser=spawn(process.env.CHROME_BIN || (process.platform==='win32'?'C:/Program Files/Google/Chrome/Application/chrome.exe':'google-chrome'),['--headless=new','--remote-debugging-port=0','--user-data-dir='+dir,'--no-first-run','about:blank'],{windowsHide:true})
const wait=ms=>new Promise(r=>setTimeout(r,ms))
async function run(){
let port=path.join(dir,'DevToolsActivePort')
for(let i=0;i<80&&!fs.existsSync(port);i++)await wait(100)
let [p]=fs.readFileSync(port,'utf8').split('\n')
const tab=(await (await fetch('http://127.0.0.1:'+p.trim()+'/json')).json()).find(x=>x.type==='page')
const ws=new WebSocket(tab.webSocketDebuggerUrl)
await new Promise(r=>ws.onopen=r)
let id=0, callbacks={}
ws.onmessage=e=>{let m=JSON.parse(e.data);if(m.id)callbacks[m.id](m.result);}
function send(method,params={}){return new Promise(r=>{callbacks[++id]=r;ws.send(JSON.stringify({id,method,params}))})}
async function js(expression){let m=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(m.exceptionDetails)throw Error(m.exceptionDetails.exception.description);return m.result.value}
await send('Runtime.enable')
await send('Page.enable')

await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true})
await send('Page.navigate',{url:base+'front/index.jsp'})
async function until(expr){
  for(let i=0;i<100;i++){
    if(await js(expr).catch(()=>false))return
    await wait(100)
  }
  throw Error('UI timeout '+expr)
}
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
  const selection=[{goodid:customer.goodid,tablename:'xiaochixinxi',buynumber:1,price:1}]
  await js("localStorage.setItem('Token',"+JSON.stringify(customer.a)+");"+
    "localStorage.setItem('orderGoods',"+JSON.stringify(JSON.stringify(selection))+");true")
  await send('Page.navigate',{url:base+'front/pages/order/confirm.jsp'})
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
ws.close()
}
let timeout
try{
  await Promise.race([run(),new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error('Chrome timeout')),level>=3?90000:45000)})])
}finally{
  clearTimeout(timeout)
  browser.kill()
  if(browser.exitCode===null)await Promise.race([new Promise(r=>browser.once('exit',r)),wait(2000)])
  assert(path.dirname(dir)===os.tmpdir() && path.basename(dir).startsWith("xh-"))
  fs.rmSync(dir,{recursive:true,force:true,maxRetries:5,retryDelay:200})
}
}
