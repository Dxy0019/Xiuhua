'use strict'
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')

// Drive the real shared UI scripts using a disposable browser store and the suite's API.
function client(base) {
  const values = new Map()
  const localStorage = {
    getItem:key=>values.get(key) || null,
    setItem:(key,value)=>values.set(key,String(value)),
    removeItem:key=>values.delete(key)
  }
  let profile, sent = 0, offline = false
  const env = {
    URL,URLSearchParams,localStorage,document:{getElementById(){return null}},location:new URL('front/pages/account/hub.jsp',base),
    addEventListener(){},XHLocale:{lang:'zh',t:zh=>zh},
    Vue:function(options) { profile = Object.assign(options.data(),options.methods) },
    fetch:(url,opts)=>{
      if (offline) return Promise.reject(Error('offline'))
      sent++
      assert.equal(url.origin,new URL(base).origin)
      return fetch(url,{...opts,signal:AbortSignal.timeout(15000)})
    }
  }
  env.window=env
  for (const asset of ['phone.js','favorites.js','agreements.js','account.js']) {
    vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../src/main/webapp/front/assets',asset),'utf8'),env)
  }
  assert.equal(env.XiuhuaPhone.normalize('8 (000) 000-00-16'),'+70000000016')
  assert.equal(env.XiuhuaPhone.normalize('+7 000 000-00-16'),'+70000000016')
  assert.equal(env.XiuhuaPhone.normalize('1234567'),'')
  return {
    profile,localStorage,store:env.XiuhuaFavorites,sent:()=>sent,
    offline:value=>{offline=value},
    signIn:(id,token)=>{values.set('userid',String(id));values.set('Token',token);values.set('sessionTable','yonghu')}
  }
}

module.exports = async function testProfile({base,b,owner,password,login,post,sql,goodid}) {
  const browser=client(base)
  const account={...require('./legal.cjs').terms,gerenzhanghao:'qaProfile',xingming:'QA Profile',shoujihaoma:'8 (000) 000-00-16',mima:password}
  await post('yonghu/register','',{...account,shoujihaoma:'1234567'},400)
  await post('yonghu/register','',account)
  const token=await login(account.gerenzhanghao)
  assert(token)
  const read=async(route,as=token)=>(await (await fetch(base+route,{
    headers:{Token:as},redirect:'error',signal:AbortSignal.timeout(15000)
  })).json())
  const profile=(await read('yonghu/session')).data
  assert.equal(profile.shoujihaoma,'+70000000016')
  const id=Number(profile.id)
  assert(Number.isSafeInteger(id) && id>0)
  await post('yonghu/update',token,{id,nianling:37})
  await post('yonghu/update',token,{id,shoujihaoma:'1234567'},400)
  await post('yonghu/update',owner,{id,shoujihaoma:'1234567'},400)
  await post('yonghu/update',token,{id,shoujihaoma:'8 (000) 000-00-17'})
  const edited=(await read('yonghu/session')).data
  assert.equal(edited.nianling,37)
  assert.equal(edited.shoujihaoma,'+70000000017')
  await post('yonghu/update',token,{id,nianling:null})
  assert.equal(sql('SELECT nianling IS NULL FROM customers WHERE id='+id),'1')
  browser.profile.profile=edited
  browser.profile.uploading=true
  await browser.profile.saveProfile()
  assert.equal(browser.sent(),0,'profile saved before avatar upload completed')

  const address={address:'Synthetic A',phone:'8 (000) 000-00-17',name:'QA',isdefault:'是'}
  await post('address/add',token,{...address,phone:'1234567'},400)
  const rows=await Promise.all(['A','B','C'].map(suffix=>post('address/add',token,{...address,address:'Synthetic '+suffix})))
  const ids=rows.map(row=>Number(row.data.id))
  assert(ids.every(value=>Number.isSafeInteger(value)&&value>0))
  assert.equal(new Set(ids).size,3)
  const defaults="SELECT COUNT(*) FROM address WHERE userid="+id+" AND isdefault='是'"
  assert.equal(sql(defaults),'1')
  assert.equal((await read('address/default')).data.phone,'+70000000017')
  await Promise.all(rows.map(row=>post('address/update',token,{...address,id:row.data.id})))
  assert.equal(sql(defaults),'1')
  const before=sql("SELECT id FROM address WHERE userid="+id+" AND isdefault='是'")
  await post('address/delete',b,[Number(before)],403)
  assert.equal(sql(defaults),'1')
  await post('address/delete',token,ids)
  assert.equal(sql('SELECT COUNT(*) FROM address WHERE userid='+id),'0')

  let errors=0
  const manager=browser.store.create(new URL(base),{onChange(){},onError(){errors++}})
  await manager.start()
  await manager.toggle(goodid)
  assert(manager.ids.has(String(goodid)))
  browser.signIn(id,token)
  browser.offline(true)
  await manager.refresh()
  assert.equal(errors,1)
  browser.offline(false)
  browser.signIn(702,b)
  await manager.refresh()
  assert.equal(manager.ids.has(String(goodid)),false,'guest favorites moved to another user')
  browser.signIn(id,token)
  await manager.refresh()
  assert(manager.ids.has(String(goodid)))
  await manager.refresh()
  assert.equal(browser.localStorage.getItem('xiuhua_favorite_dishes'),null)
  await Promise.all([1,2].map(()=>post('storeup/dishes',token,{ids:[goodid,goodid],saved:true})))
  assert.equal(sql('SELECT COUNT(*) FROM favorites WHERE userid='+id+' AND refid='+goodid),'1')
  assert.equal((await read('storeup/dishes',owner)).code,403)
  assert.equal((await read('storeup/dishes')).data.length,1)
  await manager.remove(goodid)
  await manager.refresh()
  assert(!manager.ids.has(String(goodid)))
  assert.equal((await read('storeup/dishes')).data.length,0)
  assert.equal(errors,1)
  console.log('PASS profile, age clear, avatar save guard, phone, concurrent address defaults, guest merge and favorite isolation')
}
