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
  const blocked=await fetch(base+'yonghu/login',{method:'POST',body:new URLSearchParams({username:'qaIdentity',password,...require('./legal.cjs').terms})})
  assert.notEqual((await blocked.json()).code,0)
  await post('yonghu/access/'+identityId,owner,{disabled:false})
  assert.equal((await request('yonghu/session',token)).status,401)
  const fresh=await login('qaIdentity')
  assert(fresh && fresh!==token)
  await post('yonghu/logout',fresh,{})
  assert.equal((await request('yonghu/session',fresh)).status,401)

  const invalid=await fetch(base+'yonghu/update',{method:'POST',
    headers:{Token:a,'Content-Type':'application/json'},body:'{"qa_unparsed":'})
  assert.equal(invalid.status,400)
  const envelope=await invalid.json()
  assert.equal(envelope.errorType,'invalid_input')
  assert(!JSON.stringify(envelope).includes('qa_unparsed'))
  // A protected customer in a batch must prevent all deletes and all revocations.
  const editing=await login('qaIdentity')
  await post('yonghu/delete',owner,[identityId,701],409)
  assert.equal((await request('yonghu/session',editing)).status,200)
  assert.equal((await request('yonghu/session',a)).status,200)
  await post('yonghu/update',owner,{id:identityId,gerenzhanghao:'qaA'},409)
  await post('yonghu/update',owner,{id:identityId,gerenzhanghao:' '},400)
  await post('yonghu/update',owner,{id:identityId,xingming:'QA edited'})
  assert.equal((await request('yonghu/session',editing)).status,401)
  const changing=await login('qaIdentity')
  await post('yonghu/changePassword',changing,{currentPassword:password,newPassword:password},500)
  await post('yonghu/changePassword',changing,{currentPassword:password,newPassword:'short'},500)
  const change=async suffix=>{
    const response=await fetch(base+'yonghu/changePassword',{method:'POST',
      headers:{Token:changing,'Content-Type':'application/json'},redirect:'error',signal:AbortSignal.timeout(15000),
      body:JSON.stringify({currentPassword:password,newPassword:password+suffix})})
    return (await response.json()).code
  }
  const changed=await Promise.all([change('A'),change('B')])
  assert.equal(changed.filter(code=>code===0).length,1)
  assert.equal((await request('yonghu/session',changing)).status,401)
  const updated=await post('yonghu/login','',new URLSearchParams({
    ...require('./legal.cjs').terms,username:'qaIdentity',password:password+(changed[0]===0?'A':'B')
  }))
  const customer=(await (await request('yonghu/session',updated.token)).json()).data
  assert.equal(customer.xingming,'QA edited')
  assert.equal(customer.xiangpian,uploaded.avatarPath)
  await post('yonghu/logout',updated.token,{})

  await post('users/save',owner,{username:'qaIdentityAdmin',password,role:'管理员'})
  const admin=await login('qaIdentityAdmin',true)
  const adminId=Number((await (await request('users/session',admin)).json()).data.id)
  await post('users/delete',admin,[adminId],403)
  await post('users/update',owner,{id:adminId,role:'other'},400)
  await post('users/update',owner,{id:adminId,username:'qaowner'},500)
  await post('users/update',owner,{id:adminId,password:'short'},500)
  await post('users/update',owner,{id:adminId,username:'qaRenamedAdmin',password})
  assert.equal((await request('users/session',admin)).status,401)
  const renamed=await login('qaRenamedAdmin',true)
  await post('users/changePassword',renamed,{currentPassword:password,newPassword:password+'Z'})
  assert.equal((await request('users/session',renamed)).status,401)
  const rotated=(await post('users/login','',new URLSearchParams({username:'qaRenamedAdmin',password:password+'Z'}))).token
  await post('users/delete',owner,[adminId])
  assert.equal((await request('users/session',rotated)).status,401)
  assert.equal((await request('users/session',renamed)).status,401)
  console.log('PASS atomic password change, revocation on profile edits, protected batch and staff removal')
}
