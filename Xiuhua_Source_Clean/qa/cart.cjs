'use strict'
const assert = require('node:assert/strict')

// suite.cjs has already added one dish to customer A and tested its quantity buttons.
module.exports = async function cart({base,a,b,owner,post,sql,goodid}) {
  const read = async (path, token) => {
    const response=await fetch(base+'cart/'+path,{
      headers:{Token:token},redirect:'error',signal:AbortSignal.timeout(15000)
    })
    return response.json()
  }
  const state = () => sql("SELECT id,userid,goodid,buynumber,price,goodname FROM cart WHERE userid IN (701,702) ORDER BY id")
  const aId=Number(sql("SELECT id FROM cart WHERE userid=701 AND goodid="+goodid))
  assert(aId>0)
  assert.equal(sql('SELECT COUNT(*) FROM cart WHERE userid=702'),'0')
  const item={goodid,tablename:'xiaochixinxi',buynumber:1,userid:701,goodname:'QA ignored',price:1,discountprice:1}
  const create={...item,expectedQuantity:0}
  const added=await post('cart/add',b,create)
  assert.deepEqual(added.data.list.map(row=>[row.userid,row.goodid,row.buynumber]),[[702,goodid,1]])
  await post('cart/save',b,create,409)
  await post('cart/save',b,{...item,expectedQuantity:1},400)
  assert.equal(sql('SELECT buynumber FROM cart WHERE userid=702'),'1')
  const bId=Number(sql("SELECT id FROM cart WHERE userid=702 AND goodid="+goodid))
  assert(bId>0 && aId!==bId)
  const valid = "SELECT COUNT(*) FROM cart c JOIN dishes d ON c.goodid=d.id WHERE c.userid=702 "+
    "AND c.goodname=d.xiaochimingcheng AND c.price=d.price AND c.discountprice=d.price"
  assert.equal(sql(valid),'1')
  for (const route of ['list','page','lists','query']) {
    const result=await read(route+'?userid=701&goodid='+goodid,b)
    assert.equal(result.code,0)
    const rows=route==='query' ? [result.data] : route==='lists' ? result.data : result.data.list
    assert.deepEqual(rows.map(row=>Number(row.id)),[bId])
  }
  for (const route of ['detail','info']) {
    assert.equal((await read(route+'/'+bId,b)).code,0)
    assert.equal((await read(route+'/'+bId,a)).code,404)
  }
  assert.equal((await read('list',owner)).code,403)
  const before=state()
  sql('UPDATE cart SET price=1 WHERE id='+bId)
  assert.equal((await read('detail/'+bId,b)).data.price,480)
  sql('UPDATE cart SET price=480 WHERE id='+bId)
  await post('cart/update',b,{id:aId,buynumber:7},404)
  await post('cart/delete',b,[bId,aId],404)
  await post('cart/delete',b,[bId,bId],400)
  for(const qty of [0,100,1.5]) await post('cart/update',b,{id:bId,buynumber:qty},400)
  assert.equal(state(),before)
  const updated=await post('cart/update',b,{...item,id:bId,buynumber:2,expectedQuantity:1})
  assert.deepEqual(updated.data.list.map(row=>[row.id,row.buynumber]),[[bId,2]])
  assert.equal(sql(valid+' AND c.buynumber=2'),'1')
  await post('cart/save',b,item)
  assert.equal(sql("SELECT buynumber FROM cart WHERE userid=702"),'3')
  const removed=await post('cart/delete',b,[bId])
  assert.deepEqual(removed.data.list,[])
  assert.equal(sql('SELECT COUNT(*) FROM cart WHERE userid=702'),'0')
  assert.equal(sql("SELECT buynumber FROM cart WHERE userid=701 AND id="+aId),'1')
}
