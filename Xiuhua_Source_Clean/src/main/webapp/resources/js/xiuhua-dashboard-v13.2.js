/* XIUHUA V13.2 — dashboard and quick acceptance. Server validates admin role. */
(function () {
  'use strict';
  var body = document.getElementById('recentOrders');
  if (!body) return;
  var prefix = (typeof baseUrl !== 'undefined' ? baseUrl : '/jspmh50w9/');
  var dt = document.getElementById('dashboardDate');
  if(dt)dt.textContent = new Intl.DateTimeFormat('zh-CN', {timeZone:'Europe/Moscow',year:'numeric',month:'long',day:'numeric'}).format(new Date());
  var token = sessionStorage.getItem('token');
  if (!token || sessionStorage.getItem('accountTableName') !== 'users') {
    document.getElementById('dashboardError').hidden = false;
    document.getElementById('dashboardError').textContent = '仅管理员可查看订单 / Только администратор';
    body.textContent = '无权限 / Нет доступа';return;
  }
  function request(path, init) {
    var opts=init || {}; opts.cache='no-store';
    opts.headers=Object.assign({'Token':token,'Accept':'application/json'},opts.headers||{});
    return fetch(prefix + path,opts).then(function(response){
      if(!response.ok)throw new Error('HTTP '+response.status);return response.json();
    }).then(function (res){if(res.code!==0)throw new Error(res.msg||'API error');return res;});
  }
  function reportError() {
    var e=document.getElementById('dashboardError');e.hidden=false;e.textContent='部分数据未加载，请刷新 / Ошибка загрузки';
  }
  function showStat(id, promise) {
    promise.then(function(res){var n=Number(res.data&&res.data.total);document.getElementById(id).textContent=Number.isFinite(n)?n.toLocaleString('zh-CN'):'—';})
    .catch(function(){document.getElementById(id).textContent='—';reportError();});
  }
  function key(line){var id=String(line.orderid||line.id||'');return /^XH[0-9A-F]{32}[0-9]{2}$/i.test(id)?id.slice(0,-2).toUpperCase()+'|'+String(line.userid):'legacy:'+String(line.id);}
  function group(lines) {
    var all=[],seen=Object.create(null);
    lines.forEach(function(line){var k=key(line);
      if(!Object.prototype.hasOwnProperty.call(seen,k)) {seen[k]=all.length;all.push({key:k.indexOf('legacy:')===0?String(line.orderid||line.id):k.split('|')[0],first:line,lines:[],total:0,dishes:[]});}
      var g=all[seen[k]];g.lines.push(line);g.dishes.push(line.goodname||'菜品');g.total+=Number(line.total||0);
    });
    return all.slice(0,6);
  }
  function cell(tr,text,cls){var td=document.createElement('td');td.textContent=String(text==null?'—':text);if(cls)td.className=cls;tr.appendChild(td);return td;}
  function refresh() {
    request('orders/admin/payment-page?page=1&limit=6').then(function(res){
      body.textContent='';var groups=group(Array.isArray(res.data.list)?res.data.list:[]);
      if(!groups.length){var tr=document.createElement('tr');cell(tr,'暂无订单 / Заказов пока нет','xiuhua-empty').colSpan=5;body.appendChild(tr);return;}
      groups.forEach(function(g){
        var tr=document.createElement('tr');
        var a=document.createElement('a');a.href=prefix+'jsp/modules/orders/list.jsp?focus='+encodeURIComponent(g.first.orderid||'');a.textContent=g.key;
        var td=document.createElement('td');td.className='xiuhua-order-number';td.appendChild(a);tr.appendChild(td);
        cell(tr,g.dishes.join('、'));
        cell(tr,g.total.toLocaleString('ru-RU',{minimumFractionDigits:2,maximumFractionDigits:2})+' ₽');
        var state=g.first.status||'—';
        var mixed=g.lines.some(function(l){return l.status!==g.first.status||l.paymentStatus!==g.first.paymentStatus;});
        var st=cell(tr,({'未支付':'待接单','已接单':'已接单','制作中':'制作中','配送中':'配送中','已完成':'已完成','已取消':'已取消'})[state]||state,'xiuhua-status');
        var payment=mixed?'unknown':g.first.paymentStatus;
        var payLabel=({succeeded:'测试已支付',pending:'待付款',canceled:'付款已取消',creating:'创建付款中',waiting_for_capture:'待确认',legacy_paid:'旧版已支付（未经核实）',not_started:'未创建在线付款'})[payment]||'付款状态未知';
        var pay=document.createElement('small');pay.style.display='block';pay.textContent=payLabel;st.appendChild(pay);
        if(['已接单','制作中','配送中','已完成'].indexOf(state)>=0)st.classList.add('xiuhua-status-success');
        var action=document.createElement('td');
        if(!mixed&&state==='未支付'&&/^XH[0-9A-F]{32}[0-9]{2}$/i.test(g.first.orderid||'')){
          var btn=document.createElement('button');btn.className='xiuhua-dashboard-accept';btn.type='button';btn.textContent='确认接单';
          btn.addEventListener('click',function(){
            if(!window.confirm(payment==='succeeded'?'确认接单？这仅是测试付款。 / Принять тестовый заказ?':'确认接单？尚无已核实的在线付款。 / Принять без подтверждённой оплаты?'))return;
            btn.disabled=true;
            request('orders/admin/transition',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({orderid:g.first.orderid,action:'accept'})})
            .then(function(){refresh();showStat('statPending',request('orders/admin/payment-page?page=1&limit=1&filter='+encodeURIComponent('未支付')));})
            .catch(function(err){window.alert(err.message);btn.disabled=false;});
          });action.appendChild(btn);
        }else{var link=document.createElement('a');link.href=prefix+'jsp/modules/orders/list.jsp';link.textContent='管理 ↗';action.appendChild(link);}
        tr.appendChild(action);body.appendChild(tr);
      });
    }).catch(function(){body.textContent='';var tr=document.createElement('tr');cell(tr,'订单加载失败 / Ошибка загрузки','xiuhua-empty').colSpan=5;body.appendChild(tr);reportError();});
  }
  showStat('statOrders',request('orders/admin/payment-page?page=1&limit=1'));
  showStat('statPending',request('orders/admin/payment-page?page=1&limit=1&filter='+encodeURIComponent('未支付')));
  showStat('statCustomers',request('yonghu/page?page=1&limit=1'));
  showStat('statDishes',request('xiaochixinxi/page?page=1&limit=1'));
  refresh();
})();
