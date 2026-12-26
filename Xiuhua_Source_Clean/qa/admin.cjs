'use strict'
// Invoked only by suite.cjs after it has verified the disposable Compose project.
const assert=require('node:assert/strict')
const {randomBytes}=require('node:crypto')
async function workspace(base,owner,dishCount) {
  await require('./chrome.cjs')(async ({js,send,click,until})=>{
    await send('Page.navigate',{url:base+'jsp/login.jsp'})
    await until('login origin','location.href==='+JSON.stringify(base+'jsp/login.jsp')+' && document.readyState==="complete"')
    // Use the existing synthetic session. Logging the same owner in again would invalidate suite.cjs's token.
    await js('Object.entries('+JSON.stringify({token:owner,accountTableName:'users',username:'qaowner',role:'管理员'})+
      ').forEach(([k,v])=>sessionStorage.setItem(k,v));true')
    await send('Page.navigate',{url:base+'index.jsp'})
    await until('dashboard', 'document.readyState==="complete" && document.querySelector("#statDishes")?.textContent.trim()==='+JSON.stringify(dishCount)+' && document.querySelector("#dashboardUser")?.textContent==="qaowner"')
    await click('.metric[href*="section=orders"]')
    await until('orders','!document.querySelector("#adminOrderWorkspace").hidden && document.querySelector("#overviewContent").hidden')
    for(const section of ['yonghu','xiaochileixing','mendianxinxi','yuyuexinxi','chat','config']){
      const selector='.navigation a[href$="section='+section+'"]'
      await click(selector)
      await until(section,'document.querySelector('+JSON.stringify(selector)+').getAttribute("aria-current")==="page" && '+
        '!document.querySelector("#adminDataWorkspace").hidden && document.querySelector("#moduleFrame").hidden && '+
        'document.querySelector("#adminDataWorkspace tbody") && !document.querySelector("#adminDataWorkspace > p[role=status]:not([hidden])") && '+
        'document.querySelector("#adminDataWorkspace tbody tr")')
    }
    const menu='.navigation a[href*="menu-admin-v4"]'
    const frame='document.getElementById("moduleFrame")'
    const inside=selector=>frame+'.contentDocument?.querySelector('+JSON.stringify(selector)+')'
    const visible='!'+frame+'.hidden && '+frame+'.style.visibility==="visible" && '
    await click(menu)
    await until('menu editor',visible+inside('#menuAdminDialog')+' && '+inside('.menu-admin-controls'))
    await click(menu)
    await until('menu editor second click',visible+inside('.menu-admin-controls'))
    await click('.account summary')
    await click('#dashboardProfile')
    await until('admin profile',visible+inside('#username')+'?.value==="qaowner" && '+inside('#submitBtn')+'?.disabled===false')
    await click('.account summary')
    await click('.account a[href$="/updatePassword.jsp"]')
    await until('password form',visible+inside('#oldPassword')+' && '+inside('#newPassword')+' && '+inside('#confirmPassword')+' && '+inside('#submitBtn')+'?.disabled===false')
    await click('.navigation a[href="#mainContent"]')
    await until('return to overview','!document.querySelector("#overviewContent").hidden && document.querySelector("#moduleContent").hidden')
    console.log('PASS isolated Chrome admin overview, sections, menu reopen, profile and password form')
  })
}

module.exports=async function admin({base,owner,post,sql,password}) {
  assert.match(base,/^http:\/\/127\.0\.0\.1:\d+\/xiuhua\/$/)
  assert(owner && password)
  const tag='qa'+randomBytes(6).toString('hex')
  const get=async route=>{
    const response=await fetch(base+route,{headers:{Token:owner},redirect:'error',signal:AbortSignal.timeout(15000)})
    assert.equal(response.status,200,route)
    const body=await response.json()
    assert.equal(body.code,0,route)
    return body.data
  }
  assert.equal((await get('users/session')).username,'qaowner')
  for(const route of ['users/page?page=1&limit=10','users/list']){
    const result=await get(route)
    const admins=result.list||result
    assert(admins.some(row=>row.username==='qaowner'))
    assert(admins.every(row=>!row.password))
  }
  const bounded=await get('menu/page?page=not-a-number&limit=-1')
  assert.equal(bounded.currPage,1)
  assert.equal(bounded.pageSize,10)
  assert.equal(bounded.list.length,10)
  for(const [route,target] of [
    ['jsp/modules/orders/list.jsp','index.jsp?section=orders'],
    ['jsp/modules/orders/add-or-update.jsp','jsp/modules/orders/list.jsp'],
    ['front/pages/orders/list.jsp','front/pages/account/hub.jsp?view=orders'],
    ['front/pages/orders/detail.jsp','front/pages/account/hub.jsp?view=orders'],
    ['front/pages/orders/register.jsp','front/pages/order/confirm-legacy.jsp']
  ]) {
    const response=await fetch(base+route,{redirect:'manual',signal:AbortSignal.timeout(15000)})
    assert.equal(response.status,303,route)
    assert.equal(new URL(response.headers.get('location'),base).href,base+target,route)
  }
  const bookmark=new URLSearchParams({orderStatus:'已接单',focus:'QA + 1'})
  const saved=await fetch(base+'jsp/modules/orders/list.jsp?'+bookmark,{redirect:'manual',signal:AbortSignal.timeout(15000)})
  assert.equal(saved.status,303)
  const landing=new URL(saved.headers.get('location'),base)
  assert.equal(landing.pathname,new URL('index.jsp',base).pathname)
  assert.equal(landing.searchParams.get('section'),'orders')
  for(const [key,value] of bookmark) assert.equal(landing.searchParams.get(key),value)
  console.log('PASS admin session and legacy 303 order links')

  const before=sql('SELECT COUNT(*) FROM dishes')
  assert(Number(before)>0)
  assert.equal(String((await get('menu/page?page=1&limit=1')).total),before)
  // Only names generated in this call can be used to resolve the temporary IDs.
  async function crud(route,table,key,create,updates,whileSaved) {
    assert.equal(create[key],tag)
    const where=' FROM '+table+' WHERE '+key+"='"+tag+"'"
    const lookup=()=>sql('SELECT id'+where)
    assert.equal(lookup(),'')
    try {
      const result=await post(route+'/save',owner,create)
      const id=Number(lookup())
      assert(Number.isSafeInteger(id)&&id>0,route+' synthetic record')
      if(route==='menu') assert.equal(String(result.id),String(id))
      const read=await get(route+'/info/'+id)
      assert.equal(read[key],tag)
      if(route==='yonghu') assert(!read.mima,'Customer credential returned')
      const args=new URLSearchParams({page:1,limit:10,sort:'id',order:'asc',[key]:tag})
      const page=await get(route+'/page?'+args)
      assert(page.list.some(row=>Number(row.id)===id),route+' list')
      await post(route+'/update',owner,{id,[key]:tag,...updates})
      const changed=await get(route+'/info/'+id)
      for(const [field,value] of Object.entries(updates)) {
        assert.equal(typeof value==='number'?Number(changed[field]):changed[field],value,route+' update '+field)
      }
      if(whileSaved) await whileSaved(id)
      await post(route+'/delete',owner,[id])
      assert.equal(lookup(),'',route+' delete')
    } finally {
      // Failure cleanup is limited to this run's unique test data in the disposable DB.
      if(lookup()) sql('DELETE'+where)
    }
  }
  await crud('yonghu','customers','gerenzhanghao',
    {gerenzhanghao:tag,mima:password,xingming:'QA guest',shoujihaoma:'+70000000019'},
    {xingming:'QA guest edited',nianling:28})
  await crud('mendianxinxi','restaurants','mendianbianhao',
    {mendianbianhao:tag,mendianmingcheng:'QA restaurant',mendiandizhi:'QA 1'},
    {mendianmingcheng:'QA restaurant edited',mendiandizhi:'QA 2'})
  await crud('xiaochileixing','dish_categories','xiaochileixing',
    {xiaochileixing:tag,russianname:'Тестовая категория'},
    {russianname:'Проверочная категория'},async()=>{
      assert.equal((await get('menu-categories/labels'))[tag],'Проверочная категория')
      await crud('menu','dishes','xinxibianhao',
        {xinxibianhao:tag,xiaochimingcheng:'测试菜品',xiaochileixing:tag,russianname:'Тестовое блюдо',price:24.50},
        {xiaochimingcheng:'测试新菜品',russianname:'Новое блюдо',price:28.75},async id=>{
          await post('menu/update',owner,{id,price:28.751},400)
          assert.equal(Number((await get('menu/info/'+id)).price),28.75)
        })
    })
  assert.equal(sql('SELECT COUNT(*) FROM dishes'),before)
  console.log('PASS admin CRUD customers, restaurants, categories, dishes and invalid price rejection')
  await workspace(base,owner,before)
}
