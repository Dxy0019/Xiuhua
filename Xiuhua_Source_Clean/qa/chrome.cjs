'use strict'
// Invoked only by suite.cjs after it has verified the disposable Compose project.
const assert=require('node:assert/strict')
const {spawn}=require('node:child_process')
const fs=require('node:fs')
const os=require('node:os')
const path=require('node:path')
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))

module.exports=async function chrome(run) {
  const temp=fs.realpathSync(os.tmpdir())
  const profile=fs.mkdtempSync(path.join(temp,'xh-chrome-'))
  const chrome=process.env.CHROME_BIN || (process.platform==='win32'?'C:/Program Files/Google/Chrome/Application/chrome.exe':'google-chrome')
  const browser=spawn(chrome,['--headless=new','--remote-debugging-port=0','--user-data-dir='+profile,
    '--no-first-run','--disable-background-networking','--window-size=1440,1000','about:blank'],
    {windowsHide:true,stdio:'ignore'})
  let socket,launchError
  browser.on('error',e=>{launchError=e})
  try {
    const portFile=path.join(profile,'DevToolsActivePort')
    for(let i=0;i<100&&!fs.existsSync(portFile)&&!launchError;i++) await wait(100)
    if(launchError) throw launchError
    const port=Number(fs.readFileSync(portFile,'utf8').split('\n')[0])
    assert(port>0&&port<65536)
    const tabs=await (await fetch('http://127.0.0.1:'+port+'/json',{signal:AbortSignal.timeout(5000)})).json()
    const tab=tabs.find(x=>x.type==='page' && x.url==='about:blank') || tabs.find(x=>x.type==='page')
    assert(tab,'Isolated Chrome tab not found')
    socket=new WebSocket(tab.webSocketDebuggerUrl)
    await new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>reject(Error('Chrome connection timeout')),5000)
      socket.onopen=()=>{clearTimeout(timer);resolve()}
      socket.onerror=()=>{clearTimeout(timer);reject(Error('Chrome connection error'))}
    })
    let seq=0
    const callbacks=new Map()
    socket.onmessage=event=>{
      const msg=JSON.parse(event.data)
      if(callbacks.has(msg.id)) callbacks.get(msg.id)(msg)
    }
    function send(method,params={}) {
      return new Promise((resolve,reject)=>{
        const id=++seq
        const timer=setTimeout(()=>{callbacks.delete(id);reject(Error('Chrome timeout '+method))},15000)
        callbacks.set(id,msg=>{
          clearTimeout(timer)
          callbacks.delete(id)
          if(msg.error) reject(Error('Chrome command failed '+method))
          else resolve(msg.result)
        })
        socket.send(JSON.stringify({id,method,params}))
      })
    }
    async function js(expression){
      const result=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true})
      if(result.exceptionDetails) throw Error('Page evaluation failed')
      return result.result.value
    }
    async function until(label,expr=label){
      for(let i=0;i<150;i++){
        if(await js(expr).catch(()=>false))return
        await wait(100)
      }
      throw Error('UI timeout: '+label)
    }
    const click=selector=>js('document.querySelector('+JSON.stringify(selector)+').click();true')
    await send('Page.enable')
    await send('Runtime.enable')
    await run({send,js,until,click,wait})
  } finally {
    if(socket) socket.close()
    if(browser.pid && browser.exitCode===null){
      browser.kill()
      await Promise.race([new Promise(resolve=>browser.once('exit',resolve)),wait(2000)])
    }
    assert.equal(path.dirname(fs.realpathSync(profile)),temp)
    assert(path.basename(profile).startsWith('xh-chrome-'))
    fs.rmSync(profile,{recursive:true,force:true,maxRetries:5,retryDelay:200})
  }
}
