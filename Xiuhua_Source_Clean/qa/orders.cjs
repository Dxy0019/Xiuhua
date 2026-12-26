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
    "AND table_name IN ('cart','orders','yonghu','xiaochixinxi') AND column_name IN ('price','discountprice','total','discounttotal','money') "+
    "AND data_type='decimal' AND numeric_scale=2"),'8')
  const plan=sql('EXPLAIN SELECT id FROM cart WHERE userid=701 AND tablename=\'xiaochixinxi\' AND goodid=1')
  assert(plan.includes('ix_cart_customer_dish'))
  console.log('PASS V18 legacy FLOAT fixtures, rerun, nullable amounts, indexes and current decimal columns')
}

module.exports = async function orders({ base, a, b, owner, post, sql }) {
  assert.match(base, /^http:\/\/127\.0\.0\.1:\d+\/xiuhua\/$/)
  verifyAmountsUpgrade(sql)
  const dish = Number(sql('SELECT id FROM xiaochixinxi WHERE showcaseorder=2'))
  assert(Number.isSafeInteger(dish) && dish > 0)
  const price = sql('SELECT price FROM xiaochixinxi WHERE id=' + dish)
  assert.match(price, /^\d+(\.\d+)?$/)
  for (const invalid of [-1,0.001,10000000.01]) await post('menu/update',owner,{id:dish,price:invalid},400)
  await post('menu/update',owner,{id:dish,price:'480.10'})
  assert.equal(sql('SELECT price FROM xiaochixinxi WHERE id='+dish),'480.10')
  const line = { goodid:dish, tablename:'xiaochixinxi', buynumber:1 }
  const pickup = () => ({ requestId:randomBytes(16).toString('hex'), mode:'pickup',
    name:'QA', phone:'+70000000001', items:[line] })
  const raw = async (path, token, body) => {
    const response = await fetch(base + path, { method:'POST', redirect:'error',
      headers:{Token:token,'Content-Type':'application/json'}, body:JSON.stringify(body),
      signal:AbortSignal.timeout(15000) })
    return response.json()
  }
  const submit = 'checkout/submit'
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
  sql(migrate)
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

  const order = { ...pickup(), items:[{...line,buynumber:3}] }
  const trials = await Promise.all([post(submit,a,order),post(submit,a,order)])
  assert.deepEqual(trials.map(r=>r.data.alreadySubmitted).sort(),[false,true])
  assert.equal(trials[0].data.orderId, trials[1].data.orderId)
  assert.equal(sql('SELECT CAST(subtotal AS DECIMAL(14,2)) FROM xiuhua_orders'+matching(order)), '1440.30')
  assert.equal(sql('SELECT COUNT(*) FROM orders'+matching(order)),'1')
  await post(submit,a,{...order,items:[line]},409)
  await post(submit,b,order,409)
  const orderid=trials[0].data.orderId
  assert.equal(Number((await history(a)).find(o=>o.orderid===orderid).canCancel),1)
  await post(customerCancel,b,{orderid},409)
  for(const action of ['accept','prepare']) await post(transition,owner,{orderid,action})
  await post(transition,owner,{orderid,action:'dispatch'},409)
  await post(transition,owner,{orderid,action:'complete'})
  await post(transition,owner,{orderid,action:'cancel'},409)
  assert.equal(sql('SELECT COUNT(*) FROM xiuhua_order_history'+matching(order)),'4')
  assert.equal(sql('SELECT delivery_status FROM xiuhua_orders'+matching(order)),'none')

  const prepaid = pickup()
  const awaiting = await post(submit,a,{...prepaid,paymentMode:'prepaid'})
  await post(transition,owner,{orderid:awaiting.data.orderId,action:'accept'},409)
  await post(customerCancel,a,{orderid:awaiting.data.orderId})

  sql('INSERT INTO xiuhua_stock(dish_id,available) VALUES ('+dish+',1)')
  const stale = {...pickup(),items:[{...line,cartId:9000000000}]}
  await post(submit,a,stale,409)
  assert.equal(stock(),1)
  assert.equal(sql('SELECT COUNT(*) FROM xiuhua_orders'+matching(stale)),'0')
  const last = await Promise.all([raw(submit,a,pickup()),raw(submit,b,pickup())])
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
  sql('DELETE FROM xiuhua_stock WHERE dish_id='+dish+'; UPDATE xiaochixinxi SET price='+price+' WHERE id='+dish)
  console.log('PASS order amount, replay, pickup, prepaid guard, stale-cart rollback, last stock, cancel vs accept')
}
