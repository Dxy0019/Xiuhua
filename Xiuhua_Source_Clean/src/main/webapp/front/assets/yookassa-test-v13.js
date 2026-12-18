(function () {
  'use strict';
  var root = new URL('../../../', window.location.href);
  var params = new URLSearchParams(location.search);
  function api(path, options) {
    var token = localStorage.getItem('Token');
    if (!token || token === 'null') return Promise.reject(new Error('请先登录顾客账号 / Авторизуйтесь'));
    var opts = options || {};
    opts.headers = Object.assign({Token:token,'Accept':'application/json'},opts.headers || {});
    return fetch(new URL(path,root),opts).then(function (response) {
      if (!response.ok) throw new Error('HTTP '+response.status);
      return response.json();
    }).then(function (data) {
      if (data.code!==0) throw new Error(data.msg||'支付服务不可用 / Ошибка оплаты');
      return data.data || {};
    });
  }
  function show(node, message) { if (node) node.textContent=message; }
  function makeControls() {
    var panel=document.querySelector('.xh-success-actions');
    if (!panel) return;
    var btn=document.createElement('button');
    btn.type='button';btn.className='xh-primary-link';btn.id='xh-test-pay-btn';
    btn.style.cssText='cursor:pointer;border:none;padding:12px 19px;font-size:14px;background:#1f493a;color:white;border-radius:8px;';
    btn.textContent='测试银行卡付款 / Тестовая оплата';
    var status=document.createElement('p');status.id='xh-test-pay-status';
    status.style.cssText='font-size:13px;color:#62584f;margin:6px 0 0;';
    panel.parentNode.insertBefore(status,panel);
    panel.insertBefore(btn,panel.firstChild);
    btn.addEventListener('click',function () {
      var order=window.location.search && params.get('paymentReturn')==='1'
        ? params.get('orderId') : document.querySelector('.xh-success-number strong').textContent.trim();
      if (!/^XH[0-9a-f]{32}01$/i.test(order)) { show(status,'无效订单编号');return; }
      btn.disabled=true;show(status,'正在创建测试付款… / Подготовка оплаты…');
      api('payments/yookassa/create',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({orderId:order})})
        .then(function (result) {
          if (result.status==='succeeded') {show(status,'已完成模拟付款 / Тестовая оплата успешна');return;}
          if (!result.confirmationUrl || !/^https:\/\//.test(result.confirmationUrl)) throw new Error('没有收到支付页面地址');
          location.href=result.confirmationUrl;
        }).catch(function (e) {show(status,e.message);}).finally(function () {btn.disabled=false;});
    });
    if (params.get('paymentReturn')==='1' && /^XH[0-9a-f]{32}01$/i.test(params.get('orderId') || '')) {
      btn.textContent='重新打开测试付款 / Открыть оплату';
      show(status,'正在从 ЮKassa 查询付款结果…');
      api('payments/yookassa/status?orderId='+encodeURIComponent(params.get('orderId')))
        .then(function (data) {
          var labels={succeeded:'模拟支付成功（非真实扣款）/ Тестовая оплата успешна',
            pending:'支付未完成 / Ожидание оплаты',canceled:'支付已取消 / Платёж отменён',
            creating:'支付请求正在处理 / Создание платежа',not_started:'尚未创建付款 / Платёж не создан'};
          show(status,labels[data.status]||'当前状态: '+data.status);
          if (data.status==='succeeded') btn.hidden=true;
        }).catch(function(e) {show(status,e.message);});
    } else show(status,'仅测试商店 · 不会扣真实款 / Только тестовая оплата');
  }
  var frame=document.querySelector('#app');
  if (!frame) return;
  // Vue 2.6 creates the success panel only after a checkout completes.
  var observer=new MutationObserver(function () {if (document.querySelector('.xh-success-actions') && !document.getElementById('xh-test-pay-btn')) makeControls();});
  observer.observe(frame,{childList:true,subtree:true});
  document.addEventListener('DOMContentLoaded',function () {
    if (params.get('paymentReturn')==='1' && /^XH[0-9a-f]{32}01$/i.test(params.get('orderId')||'')) {
      // Backend still authorizes status with the customer's Token.
      // After returning from YooKassa, Vue's initial `success` is null; show the same success panel
      // by filling its existing markup safely with static strings and order id text.
      var dataFrame=document.querySelector('.xh-columns');
      if (dataFrame) dataFrame.style.display='none';
      var host=document.createElement('div');host.className='xh-success xh-panel';host.setAttribute('role','status');
      host.innerHTML='<div class="xh-success-icon">✓</div><h2>测试付款结果 / Результат тестовой оплаты</h2>'
        +'<p>测试环境中不会扣真实款 / Реальные деньги не списываются</p>'
        +'<div class="xh-success-number">订单编号 / № заказа<br><strong></strong></div>'
        +'<div class="xh-success-actions"><a class="xh-primary-link" href="../order/list.jsp">我的订单 / Мои заказы</a></div>';
      host.querySelector('strong').textContent=params.get('orderId');
      var main=document.querySelector('.xh-shell .xh-titlebar');
      if (main) main.insertAdjacentElement('afterend',host);
      makeControls();
    }
  });
})();
