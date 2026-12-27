// Only synthetic payment / refund confirmations in the isolated QA database.
// The browser cannot post payment status, merchant credentials or refund amounts.
const assert=require('node:assert/strict')
const {randomBytes}=require('node:crypto')
module.exports=async function commerce({base,a,b,owner,post,sql,goodid}){
  assert.match(base,/^http:\/\/127\.0\.0\.1:\d+\/xiuhua\/$/)
  const line={goodid,tablename:'xiaochixinxi',buynumber:1}
  const delivery={mode:'delivery',addressId:701,items:[line],paymentMode:'prepaid'}
  const summary=async token=>(await (await fetch(base+'loyalty/summary',{headers:{Token:token}})).json()).data
  const quote=async (data,code=0)=>(await post('checkout/quote',a,data,code)).data
  assert.equal((await quote(delivery)).total,580.25)
  assert.equal((await quote({...delivery,items:[{...line,buynumber:3}]})).total,1440)
  assert.equal((await quote({...delivery,mode:'pickup'})).deliveryFee,0)
  await post('checkout/quote',b,delivery,400)
  const submit=async()=> (await post('checkout/submit',a,{...delivery,...require('./legal.cjs').offer,quoteId:(await quote(delivery)).quoteId,
    requestId:randomBytes(16).toString('hex')})).data
  const {orderId}=await submit(),prefix=orderId.slice(0,34)
  assert.match(prefix,/^XH[0-9A-F]{32}$/)
  const reconcile=(code=0)=>post('commerce/reconcile',owner,{prefix},code)
  const checkAdmin=async expected=>{
    const route='orders/admin/payment-page?limit=1&search='+prefix
    const response=await fetch(base+route,{headers:{Token:owner}})
    assert.equal(response.status,200)
    const page=(await response.json()).data
    assert.equal(page.total,1)
    assert.equal(page.list[0].orderid,orderId)
    assert.equal(page.list[0].paymentStatus,expected)
    assert.equal(page.list[0].deliveryFee,100.25)
    assert.equal((await fetch(base+route,{headers:{Token:b}})).status,403)
    for (const filter of ['已支付','已退款']) {
      const expectedHere=filter==='已支付'?expected==='succeeded':['refunded','partially_refunded'].includes(expected)
      for (const token of [a,b]) {
        const res=await fetch(base+'orders/list?grouped=1&limit=30&status='+encodeURIComponent(filter),
          {headers:{Token:token}})
        const row=(await res.json()).data.list.find(o=>o.orderPrefix===prefix)
        assert.equal(Boolean(row),token===a && expectedHere,'customer order filter '+filter+' '+expected)
        if(row) assert.equal(row.paymentStatus,expected==='succeeded'?'paid':expected)
      }
    }
  }
  const transition=action=>post('orders/admin/transition',owner,{orderid:orderId,action})
  const state=()=>sql("SELECT payment_status FROM xiuhua_orders WHERE order_prefix='"+prefix+"'")
  const count=()=>sql("SELECT COUNT(*) FROM xiuhua_financial_events WHERE order_prefix='"+prefix+"'")
  const denied=await fetch(base+'commerce/reconcile',{method:'POST',headers:{Token:a,'Content-Type':'application/json'},body:JSON.stringify({prefix})})
  assert.equal(denied.status,403)
  sql("INSERT INTO xiuhua_payment_attempts(order_prefix,user_id,amount,payment_id,idempotence_key,status) "+
      "VALUES('"+prefix+"',701,580.24,'qa-payment','qa-key','succeeded')")
  await reconcile(409)
  assert.equal(state(),'unpaid')
  await checkAdmin('review')
  assert.equal(count(),'0')
  sql("UPDATE xiuhua_payment_attempts SET amount=580.25 WHERE payment_id='qa-payment'")
  await Promise.all([reconcile(),reconcile()])
  assert.equal(state(),'paid')
  await checkAdmin('succeeded')
  assert.equal(count(),'1')
  assert.equal((await summary(a)).points,0)
  for(const action of ['accept','prepare','dispatch']) await transition(action)
  // No automatic in-transit refunds before the restaurant confirms what was delivered.
  sql("INSERT INTO xiuhua_refunds(refund_id,payment_id,food,delivery,currency,status) "+
    "VALUES('qa-transit','qa-payment',480,100.25,'RUB','succeeded')")
  await reconcile(409)
  assert.equal(state(),'paid')
  assert.equal(count(),'1')
  sql("DELETE FROM xiuhua_refunds WHERE refund_id='qa-transit'")
  await transition('complete')
  const balance=await summary(a)
  assert.deepEqual(balance.tiers.map(t=>[t.minimum,t.delivery,t.restaurant]),
    [[0,10,3],[5000,10,5],[30000,10,10],[60000,15,15],[90000,20,20]])
  assert.equal(balance.enabled,true)
  assert.equal(balance.points,48)
  assert.equal(balance.spend,480)
  assert.equal(balance.remaining,4520)
  assert.equal((await summary(b)).points,0)
  const refund=(id,food,fee)=>sql("INSERT INTO xiuhua_refunds(refund_id,payment_id,food,delivery,currency,status) "+
    "VALUES('qa-"+id+"','qa-payment',"+food+","+fee+",'RUB','succeeded')")
  refund('1',0.01,0)
  await reconcile()
  await reconcile()
  assert.equal(state(),'partially_refunded')
  await checkAdmin('partially_refunded')
  assert.equal((await summary(a)).points,47)
  refund('2',480,100.25)
  await reconcile(409)
  assert.equal(count(),'2')
  assert.equal((await summary(a)).points,47)
  sql("UPDATE xiuhua_refunds SET food=479.99 WHERE refund_id='qa-2'")
  await reconcile()
  await reconcile()
  assert.equal(state(),'refunded')
  await checkAdmin('refunded')
  assert.equal(count(),'3')
  assert.equal((await summary(a)).points,0)
  assert.equal((await summary(a)).spend,0)
  assert.equal(sql("SELECT SUM(food+delivery) FROM xiuhua_financial_events WHERE order_prefix='"+prefix+"'"),'0.00')
  const cancelOrder=await submit(),cancelKey=cancelOrder.orderId.slice(0,34)
  assert.match(cancelKey,/^XH[0-9A-F]{32}$/)
  sql("INSERT INTO xiuhua_payment_attempts(order_prefix,user_id,amount,payment_id,idempotence_key,status) "+
    "VALUES('"+cancelKey+"',701,580.25,'qa-cancel','qa-second','succeeded')")
  await post('commerce/reconcile',owner,{prefix:cancelKey})
  await post('orders/cancel',a,{orderid:cancelOrder.orderId},409)
  sql("INSERT INTO xiuhua_refunds(refund_id,payment_id,food,delivery,currency,status) "+
      "VALUES('qa-cancel-all','qa-cancel',480,100.25,'RUB','succeeded')")
  await post('commerce/reconcile',owner,{prefix:cancelKey})
  await post('orders/cancel',a,{orderid:cancelOrder.orderId})
  assert.equal((await summary(a)).points,0)
  assert.equal(sql("SELECT status FROM xiuhua_orders WHERE order_prefix='"+cancelKey+"'"),'已取消')
  console.log('PASS payment before cancellation requires confirmed refund')
  console.log('PASS trial delivery, payment replay, completion, points, partial/full refunds, reconciliation')
}
