// Run only with qa/suite.cjs's ephemeral database and synthetic accounts.
const assert = require('node:assert/strict')
const { randomBytes } = require('node:crypto')

// Create only synthetic shadow tables inside the ephemeral database. The test
// imports schema definitions only, not rows or privileges from any dump.
function verifyAmountsUpgrade(sql) {
  const fs=require('node:fs')
  const schema=fs.readFileSync(__dirname+'/../db/jspmh50w9.example.sql','utf8')
  const migration=fs.readFileSync(__dirname+'/../db/migrations/V18_amounts.sql','utf8')
  const tables=['cart','orders','address','yonghu','token','xiaochixinxi','storeup']
  const names=tables.join('|')
  const sample=tables.map(name=>{
    const start='CREATE TABLE `'+name+'`'
    const match=schema.match(new RegExp(start+' [^;]+;'))
    assert(match,'missing fixture schema '+name)
    return match[0].replace(start,'CREATE TABLE qa_v18_'+name)
  }).join('\n')
  // Only rename table references, never the token or address column names.
  const migrate=migration.replace(new RegExp("(FROM |JOIN |ALTER TABLE |table_name=')("+names+")\\b","g"),'$1qa_v18_$2')
  assert(!new RegExp("(FROM |JOIN |ALTER TABLE |table_name=')("+names+")\\b","g").test(migrate))
  sql(sample+"\nALTER TABLE qa_v18_xiaochixinxi ADD showcaseorder INT NULL;"+
    "INSERT INTO qa_v18_xiaochixinxi(id,xinxibianhao,xiaochimingcheng,price) VALUES (17,'qa','qa',480.10);"+
    "INSERT INTO qa_v18_yonghu(id,gerenzhanghao,mima,xingming,money) VALUES(31,'qa','','qa',321.50);"+
    "INSERT INTO qa_v18_cart(userid,goodid,buynumber,price,discountprice) VALUES(31,17,3,480.10,NULL);"+
    "INSERT INTO qa_v18_orders(orderid,userid,goodid,buynumber,price,total,discounttotal) VALUES ('old-test',31,17,3,480.10,1440.30,NULL)")
  sql(migrate)
  sql(migrate)
  assert.equal(sql("SELECT CONCAT_WS(',',o.orderid,o.userid,o.price,o.total,d.price,c.price,c.discountprice IS NULL,o.discounttotal IS NULL,u.money) "+
    "FROM qa_v18_orders o JOIN qa_v18_yonghu u ON u.id=o.userid JOIN qa_v18_cart c ON c.userid=u.id "+
    "JOIN qa_v18_xiaochixinxi d ON d.id=o.goodid"),'old-test,31,480.10,1440.30,480.10,480.10,1,1,321.50')
  assert.equal(sql("SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() "+
    "AND table_name IN ('cart','orders','customers','dishes') AND column_name IN ('price','discountprice','total','discounttotal','money') "+
    "AND data_type='decimal' AND numeric_scale=2"),'8')
  const plan=sql("EXPLAIN SELECT id FROM cart WHERE userid=701 AND tablename='xiaochixinxi' ORDER BY goodid")
  assert(plan.includes('ix_cart_customer_dish'))
  console.log('PASS V18 legacy FLOAT fixtures, rerun, nullable amounts, indexes and current decimal columns')
}

module.exports = async function orders({ base, a, b, owner, post, sql }) {
  assert.match(base, /^http:\/\/127\.0\.0\.1:\d+\/xiuhua\/$/)
  verifyAmountsUpgrade(sql)
  const dish = Number(sql('SELECT id FROM dishes WHERE showcaseorder=2'))
  assert(Number.isSafeInteger(dish) && dish > 0)
  const price = sql('SELECT price FROM dishes WHERE id=' + dish)
  assert.match(price, /^\d+(\.\d+)?$/)
  for (const invalid of [-1,0.001,10000000.01]) await post('menu/update',owner,{id:dish,price:invalid},400)
  await post('menu/update',owner,{id:dish,price:'480.10'})
  assert.equal(sql('SELECT price FROM dishes WHERE id='+dish),'480.10')
  const line = { goodid:dish, tablename:'xiaochixinxi', buynumber:1 }
  const pickup = () => ({ ...require('./legal.cjs').offer, requestId:randomBytes(16).toString('hex'), mode:'pickup',
    name:'QA', phone:'+70000000001', items:[line] })
  const raw = async (path, token, body) => {
    const response = await fetch(base + path, { method:'POST', redirect:'error',
      headers:{Token:token,'Content-Type':'application/json'}, body:JSON.stringify(body),
      signal:AbortSignal.timeout(15000) })
    return response.json()
  }
  const submit = 'checkout/submit'
  const quoted=async (token,data)=> {
    const quote=(await post('checkout/quote',token,data)).data
    assert.match(quote.quoteId,/^[a-zA-Z0-9_-]{43}$/)
    return {...data,quoteId:quote.quoteId}
  }
  const transition = 'orders/admin/transition'
  const customerCancel = 'orders/cancel'
  const prefix = order => 'XH' + order.requestId.toUpperCase()
  const matching = order => " WHERE order_prefix='" + prefix(order) + "'"
  const stock = () => Number(sql('SELECT available FROM xiuhua_stock WHERE dish_id=' + dish))

  // Exercise an in-place, repeatable upgrade in the disposable QA schema.
  const legacy=prefix(pickup()), ambiguous=prefix(pickup())
  const inserted = [legacy+'01',legacy+'02',ambiguous+'01',ambiguous+'02']
  const rows=inserted.map((id,i)=>"('"+id+"',"+(i===3?702:701)+","+dish+",1,10.03,10.03,'未支付','自取 / Самовывоз | QA')")
  sql("INSERT INTO orders(orderid,userid,goodid,buynumber,price,total,status,address) VALUES "+rows.join(','))
  const migrate=require('node:fs').readFileSync(__dirname+'/../db/migrations/V19_orders.sql','utf8')
  sql(migrate)
  inserted.push(legacy+'03')
  sql("INSERT INTO orders(orderid,userid,goodid,buynumber,price,total,status,address) "+
    "VALUES ('"+legacy+"03',701,"+dish+",1,10.03,10.03,'未支付','自取 / Самовывоз | QA')")
  sql(migrate)
  assert.equal(sql("SELECT COUNT(*) FROM orders WHERE orderid='"+legacy+"03' AND order_prefix IS NULL"),'1')
  assert.equal(sql("SELECT CONCAT_WS(',',mode,payment_mode,line_count,subtotal) FROM xiuhua_orders WHERE order_prefix='"+legacy+"'"),'pickup,legacy,2,20.06')
  assert.equal(sql("SELECT COUNT(*) FROM xiuhua_order_history WHERE order_prefix='"+legacy+"'"),'1')
  assert.equal(sql("SELECT COUNT(*) FROM orders WHERE LEFT(orderid,34)='"+ambiguous+"' AND order_prefix IS NULL"),'2')
  await post(transition,owner,{orderid:legacy+'01',action:'accept'},409)
  const history=async token => {
    const response=await fetch(base+'orders/list?grouped=1&limit=30',{headers:{Token:token},signal:AbortSignal.timeout(15000)})
    const result=await response.json()
    assert.equal(result.code,0,'customer grouped order history')
    return result.data.list
  }
  const visible=(await history(a)).filter(o=>o.orderPrefix===legacy)
  assert.equal(visible.length,2)
  assert.equal(Number(visible[0].canCancel),0)
  assert(!(await history(b)).some(o=>o.orderPrefix===legacy))
  sql("DELETE FROM orders WHERE orderid IN ('"+inserted.join("','")+"');"+
      "DELETE FROM xiuhua_order_history WHERE order_prefix='"+legacy+"';"+
      "DELETE FROM xiuhua_orders WHERE order_prefix='"+legacy+"'")
  console.log('PASS order header backfill twice, ambiguous lines retained, grouped customer history ownership')

  for (const [path,route] of [
    ['front/pages/orders/add.jsp','front/pages/order/confirm-legacy.jsp'],
    ['front/pages/orders/center.jsp','front/pages/account/hub.jsp?view=orders'],
    ['jsp/modules/orders/add-or-update.jsp','jsp/modules/orders/list.jsp']
  ]) {
    const response=await fetch(base+path,{redirect:'manual',signal:AbortSignal.timeout(15000)})
    assert.equal(response.status,303,path)
    assert.equal(new URL(response.headers.get('location'),base).href,base+route)
  }
  const originalCount = sql('SELECT COUNT(*) FROM orders')
  for(const path of ['orders/add','orders/save','orders/update','orders/delete']){
    const response = await raw(path,a,{})
    assert([403,410].includes(response.code),path+' should be retired')
  }
  assert.equal(sql('SELECT COUNT(*) FROM orders'), originalCount)

  // Two different additions compete for the last slot. At capacity, a current
  // item may still be changed. Two writes based on one snapshot cannot both win.
  const ids=sql("SELECT id FROM dishes WHERE showcaseorder BETWEEN 1 AND 31 ORDER BY showcaseorder").split(/\s+/).map(Number)
  assert.equal(ids.length,31)
  assert(ids.every(n=>Number.isSafeInteger(n)&&n>0))
  assert.equal(sql("SELECT COUNT(*) FROM cart WHERE userid=702"),'0')
  sql("INSERT INTO cart(userid,goodid,buynumber,price) SELECT 702,id,1,price FROM dishes WHERE showcaseorder BETWEEN 1 AND 29")
  const additions=await Promise.all(ids.slice(29).map(goodid=>raw('cart/save',b,{...line,goodid})))
  assert.deepEqual(additions.map(r=>r.code).sort(),[0,409])
  assert.equal(sql("SELECT COUNT(*) FROM cart WHERE userid=702"),'30')
  const rowsAtCapacity=(await (await fetch(base+'cart/list',{headers:{Token:b}})).json()).data.list
  const basket={...pickup(),items:rowsAtCapacity.map(row=>({...line,goodid:row.goodid}))}
  const batchQuote=(await post('checkout/quote',b,basket)).data
  assert.equal(batchQuote.lines.length,30)
  const tooMany={...pickup(),items:ids.map(goodid=>({...line,goodid}))}
  await post('checkout/quote',b,tooMany,400)
  await post(submit,b,tooMany,400)
  const id=rowsAtCapacity.find(row=>Number(row.goodid)===dish).id
  const change=(n,expected)=>raw('cart/update',b,{id,goodid:dish,buynumber:n,expectedQuantity:expected})
  const edits=await Promise.all([change(5,1),change(6,1)])
  assert.deepEqual(edits.map(r=>r.code).sort(),[0,409])
  sql('INSERT INTO xiuhua_stock(dish_id,available) VALUES ('+dish+',2)')
  const current=Number(sql("SELECT buynumber FROM cart WHERE id="+id))
  assert.equal((await change(current-1,current)).code,0)
  assert.equal((await change(current,current-1)).code,409)
  assert.equal(stock(),2)
  const stockRow=await (await fetch(base+'cart/detail/'+id,{headers:{Token:b}})).json()
  assert.equal(stockRow.data.stock,2)
  assert(stockRow.data.buynumber>stockRow.data.stock)
  await post('checkout/quote',b,{...pickup(),items:[{...line,buynumber:3}]},409)
  sql('UPDATE cart SET price=1,discountprice=1 WHERE id='+id)
  const live=(await (await fetch(base+'cart/list',{headers:{Token:b}})).json()).data.list.find(row=>row.id===id)
  assert.equal(live.price,480.10)
  assert.equal(live.discountprice,480.10)
  assert.equal(live.stock,2)
  const snapshot=rowsAtCapacity.map(row=>({id:row.id,expectedQuantity:row.buynumber}))
  await post('cart/delete',b,snapshot,409)
  assert.equal(sql('SELECT COUNT(*) FROM cart WHERE userid=702'),'30','stale clear must be atomic')
  await post('cart/delete',b,snapshot.filter(row=>row.id!==id))
  sql('DELETE FROM xiuhua_stock WHERE dish_id='+dish)
  assert.equal((await change(99,current-1)).code,0)
  await post('cart/save',b,line,400)
  assert.equal((await change(1,99)).code,0)
  const lastUnit=[{id,expectedQuantity:1}]
  const [removed,raised]=await Promise.all([raw('cart/delete',b,lastUnit),change(2,1)])
  if (removed.code===0) {
    assert.equal(raised.code,404)
  } else {
    assert.equal(raised.code,0)
    assert.equal(removed.code,409)
    assert.equal(sql('SELECT buynumber FROM cart WHERE id='+id),'2','stale removal discarded the other edit')
    await post('cart/delete',b,[{id,expectedQuantity:2}])
  }
  assert.equal(sql('SELECT COUNT(*) FROM cart WHERE userid=702'),'0')
  console.log('PASS cart last slot, guarded last-unit removal and clear, 99 limit, live price/stock, batched 30 lines')

  // Same total, different unit prices. A stale approval cannot buy the changed basket.
  const pair={...pickup(),items:[line,{...line,goodid:ids[0]}]}
  const prior=await quoted(a,pair)
  await post(submit,a,pair,409)
  sql('UPDATE dishes SET price=price+0.01 WHERE id='+dish+'; UPDATE dishes SET price=price-0.01 WHERE id='+ids[0])
  assert.equal((await post(submit,a,prior,409)).quoteChanged,true)
  assert.equal(sql('SELECT COUNT(*) FROM xiuhua_orders'+matching(pair)),'0')
  const fresh=await quoted(a,pair)
  assert.notEqual(fresh.quoteId,prior.quoteId)
  const confirmed=(await post(submit,a,fresh)).data
  assert.equal(confirmed.subtotal,960.10)
  sql('UPDATE dishes SET price=price-0.01 WHERE id='+dish+'; UPDATE dishes SET price=price+0.01 WHERE id='+ids[0])
  assert.equal((await post(submit,a,fresh)).data.alreadySubmitted,true)
  await post(customerCancel,a,{orderid:confirmed.orderId})
  console.log('PASS same-total repricing requires approval, retry preserves committed receipt')

  const order = await quoted(a,{ ...pickup(), items:[{...line,buynumber:3}] })
  const trials = await Promise.all([post(submit,a,order),post(submit,a,order)])
  assert.deepEqual(trials.map(r=>r.data.alreadySubmitted).sort(),[false,true])
  assert.equal(trials[0].data.orderId, trials[1].data.orderId)
  assert.equal(sql('SELECT CAST(subtotal AS DECIMAL(14,2)) FROM xiuhua_orders'+matching(order)), '1440.30')
  assert.equal(sql('SELECT COUNT(*) FROM orders'+matching(order)),'1')
  await post(submit,a,{...order,items:[line]},409)
  await post(submit,b,order,409)
  const orderid=trials[0].data.orderId
  async function staffActions(id) {
    const queue=await fetch(base+'orders/admin/payment-page?page=1&limit=100',{headers:{Token:owner}})
    const item=(await queue.json()).data.list.find(o=>o.orderid===id)
    assert.ok(item)
    return item.availableActions
  }
  assert.deepEqual(await staffActions(orderid),['accept','cancel'])
  assert.equal(Number((await history(a)).find(o=>o.orderid===orderid).canCancel),1)
  await post(customerCancel,b,{orderid},409)
  for(const action of ['accept','prepare']) await post(transition,owner,{orderid,action})
  assert.deepEqual(await staffActions(orderid),['complete','cancel'])
  await post(transition,owner,{orderid,action:'dispatch'},409)
  await post(transition,owner,{orderid,action:'complete'})
  await post(transition,owner,{orderid,action:'cancel'},409)
  assert.equal(sql('SELECT COUNT(*) FROM xiuhua_order_history'+matching(order)),'4')
  assert.equal(sql('SELECT delivery_status FROM xiuhua_orders'+matching(order)),'none')

  const prepaid = await quoted(a,pickup())
  const awaiting = await post(submit,a,{...prepaid,paymentMode:'prepaid'})
  assert.deepEqual(await staffActions(awaiting.data.orderId),['cancel'])
  await post(transition,owner,{orderid:awaiting.data.orderId,action:'accept'},409)
  await post(customerCancel,a,{orderid:awaiting.data.orderId})

  sql('INSERT INTO xiuhua_stock(dish_id,available) VALUES ('+dish+',1)')
  // A stale second line must roll back the first line's deletion and order writes.
  const [firstDish,secondDish]=[dish,ids[0]].sort((x,y)=>x-y)
  await post('cart/save',a,{...line,goodid:firstDish})
  const firstCart=Number(sql('SELECT id FROM cart WHERE userid=701 AND goodid='+firstDish))
  assert(Number.isSafeInteger(firstCart) && firstCart>0)
  const stale=await quoted(a,{...pickup(),items:[
    {...line,goodid:firstDish,cartId:firstCart},{...line,goodid:secondDish,cartId:9000000000}
  ]})
  await post(submit,a,stale,409)
  assert.equal(stock(),1)
  assert.equal(sql('SELECT buynumber FROM cart WHERE userid=701 AND id='+firstCart),'1')
  for (const table of ['xiuhua_orders','orders','xiuhua_order_history'])
    assert.equal(sql('SELECT COUNT(*) FROM '+table+matching(stale)),'0')
  await post('cart/delete',a,[{id:firstCart,expectedQuantity:1}])
  const [first,second]=await Promise.all([quoted(a,pickup()),quoted(b,pickup())])
  const last = await Promise.all([raw(submit,a,first),raw(submit,b,second)])
  assert.deepEqual(last.map(r=>r.code).sort(),[0,409])
  assert.equal(stock(),0)
  const winner = last.findIndex(r=>r.code===0)
  const data = {orderid:last[winner].data.orderId}
  const actions = await Promise.all([
    raw(customerCancel,[a,b][winner],data),
    raw(transition,owner,{...data,action:'accept'})
  ])
  assert.deepEqual(actions.map(r=>r.code).sort(),[0,409])
  if(actions[1].code===0) await post(transition,owner,{...data,action:'cancel'})
  await post(transition,owner,{...data,action:'cancel'},409)
  assert.equal(stock(),1)
  sql('DELETE FROM xiuhua_stock WHERE dish_id='+dish+'; UPDATE dishes SET price='+price+' WHERE id='+dish)
  console.log('PASS order amount, replay, pickup, prepaid guard, stale-cart rollback, last stock, cancel vs accept')
}
