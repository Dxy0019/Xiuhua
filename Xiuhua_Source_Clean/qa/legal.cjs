'use strict'
const assert = require('node:assert/strict')
const version = '2026-12-27.1'
const terms = {termsVersion:version,legalLanguage:'ru'}
const offer = {offerVersion:version,legalLanguage:'zh'}
const events = 'xiuhua_legal_events'

async function verify({a,b,owner,password,base,post,sql},order) {
  const count = code => Number(sql("SELECT COUNT(*) FROM "+events+" WHERE document_code='"+code+"'"))
  assert.equal(count('terms'),2)
  for (const invalid of [{},{...terms,termsVersion:'old'},{...terms,legalLanguage:'en'}]) {
    const form = new URLSearchParams({username:'qaA',password,...invalid})
    await post('yonghu/login','',form,400)
    await post('yonghu/register','',{...invalid,gerenzhanghao:'qaLegal',mima:password,xingming:'QA Legal',shoujihaoma:'+70000000017'},400)
  }
  assert.equal(count('terms'),2)
  assert.equal(sql("SELECT COUNT(*) FROM customers WHERE gerenzhanghao='qaLegal'"),'0')
  for (const invalid of [{},{...offer,offerVersion:'old'},{...offer,legalLanguage:'en'}]) {
    await post('checkout/submit',a,{...order,...invalid},400)
  }
  assert.equal(count('offer'),0)
  assert.equal(sql('SELECT COUNT(*) FROM xiuhua_orders'),'0')
  const route = 'legal/preferences'
  const get = token => fetch(base+route+'?userId=701',{headers:{Token:token},redirect:'error',signal:AbortSignal.timeout(10000)})
  const preferences = async token => (await (await get(token)).json()).data
  assert.equal((await get('')).status,401)
  assert.equal((await get(owner)).status,403)
  const disabled={consent:false,marketing:false}
  assert.deepEqual(await preferences(a),disabled)
  const change={document:'consent',accepted:true,version,legalLanguage:'zh'}
  for (const invalid of [{accepted:'true'},{document:'offer'},{version:'old'},{legalLanguage:'en'}])
    await post(route,a,{...change,...invalid},400)
  assert.equal(count('consent'),0)
  await Promise.all([post(route,a,change),post(route,a,change)])
  assert.equal(count('consent'),1)
  assert.deepEqual(await preferences(a),{...disabled,consent:true})
  assert.deepEqual(await preferences(b),disabled)
  assert.deepEqual((await post(route,a,{...change,document:'marketing'})).data,{consent:true,marketing:true})
  assert.deepEqual((await post(route,a,{...change,accepted:false})).data,{...disabled,marketing:true})
  await post(route,a,{...change,document:'marketing',accepted:false})
  assert.deepEqual(await preferences(a),disabled)
  for (const key of ['consent','marketing']) assert.equal(count(key),2)
  console.log('PASS agreements: invalid login, signup and offer blocked, private grants and withdrawals persisted exactly once')
}

function checkOrder(sql,orderId) {
  const prefix=orderId.slice(0,34)
  assert.match(prefix,/^XH[0-9A-F]{32}$/)
  const row=sql("SELECT CONCAT_WS(',',user_id,document_version,legal_language,accepted,order_prefix) FROM "+events+" WHERE document_code='offer'")
  assert.equal(row,'701,'+version+',zh,1,'+prefix)
}
module.exports={verify,checkOrder,terms,offer}
