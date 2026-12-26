'use strict'
const assert = require('node:assert/strict')

// Only called by suite.cjs against its disposable Compose database.
module.exports = async function identity({base,a,b,owner,post,sql,login,password,goodid}) {
  const request = (path,token,headers={}) => fetch(base+path,{
    headers:{Token:token,...headers},redirect:'error',signal:AbortSignal.timeout(15000)
  })
  assert.equal((await request('yonghu/session','')).status,401)
  assert.equal((await request('yonghu/session',owner)).status,403)
  assert.equal((await request('yonghu/page',a)).status,403)
  assert.equal((await request('yonghu/session',a,{Origin:'https://example.invalid'})).status,403)
  assert.equal((await request('option/xiaochileixing/xiaochileixing','')).status,200)
  assert.equal((await request('menu-categories/labels','')).status,200)
  const dish = await (await request('xiaochixinxi/info/'+goodid,a)).json()
  assert.equal(dish.code,0)
  assert.equal(Number(dish.data.id),goodid)
  sql("INSERT INTO favorites(userid,refid,tablename,name,picture) VALUES "+
    "(701,1,'mendianxinxi','qa-store-a',''),(702,2,'mendianxinxi','qa-store-b','')")
  for (const [customer,id,other] of [[a,701,702],[b,702,701]]) {
    const saved=await (await request('storeup/list?page=1&limit=100&userid='+other,customer)).json()
    assert.equal(saved.code,0)
    assert(saved.data.list.length && saved.data.list.every(row=>Number(row.userid)===id))
  }
  assert.equal((await request('storeup/list','')).status,401)
  assert.equal((await request('storeup/list',owner)).status,403)
  const otherId=sql("SELECT id FROM favorites WHERE userid=702 AND name='qa-store-b'")
  assert(Number(otherId)>0)
  const removed=await fetch(base+'storeup/delete',{method:'POST',headers:{Token:a,'Content-Type':'application/json'},
    body:JSON.stringify([Number(otherId)]),redirect:'error',signal:AbortSignal.timeout(15000)})
  assert.equal(removed.status,404,'legacy unscoped delete must not exist')
  assert.equal(sql('SELECT COUNT(*) FROM favorites WHERE userid=702 AND id='+otherId),'1')
  sql("INSERT INTO customers(gerenzhanghao,mima,xingming) VALUES ('qaIdentity','"+password+"','QA')")
  const identityId=Number(sql("SELECT id FROM customers WHERE gerenzhanghao='qaIdentity'"))
  assert(Number.isSafeInteger(identityId) && identityId>0)
  await post('yonghu/access/'+identityId,a,{disabled:true},403)
  const token=await login('qaIdentity')
  assert(token)
  const upload = async bytes => {
    const data=new FormData()
    data.append('file',new Blob([bytes],{type:'image/png'}),'avatar.png')
    return (await fetch(base+'file/upload',{method:'POST',headers:{Token:token},body:data,
      redirect:'error',signal:AbortSignal.timeout(15000)})).json()
  }
  assert.equal((await upload('not an image')).code,400)
  const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64')
  const uploaded=await upload(png)
  assert.equal(uploaded.code,0)
  assert.match(uploaded.avatarPath,/^file\/avatar\/[a-f0-9]{32}$/)
  await post('yonghu/update',token,{id:identityId,xiangpian:uploaded.avatarPath})
  await post('yonghu/update',b,{id:702,xiangpian:uploaded.avatarPath},400)
  assert.equal((await request(uploaded.avatarPath,token)).headers.get('content-type'),'image/png')
  assert.equal((await request(uploaded.avatarPath,b)).status,404)
  assert.equal((await request(uploaded.avatarPath,'')).status,401)
  await post('yonghu/access/'+identityId,owner,{disabled:true})
  assert.equal((await request('yonghu/session',token)).status,401)
  const blocked=await fetch(base+'yonghu/login',{method:'POST',body:new URLSearchParams({username:'qaIdentity',password})})
  assert.notEqual((await blocked.json()).code,0)
  await post('yonghu/access/'+identityId,owner,{disabled:false})
  assert.equal((await request('yonghu/session',token)).status,401)
  const fresh=await login('qaIdentity')
  assert(fresh && fresh!==token)
  await post('yonghu/logout',fresh,{})
  assert.equal((await request('yonghu/session',fresh)).status,401)
}
