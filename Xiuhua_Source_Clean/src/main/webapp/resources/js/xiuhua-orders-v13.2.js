/* XIUHUA V13.2: staff-only queue. UI only; API performs authorization and transitions. */
(function () {
  'use strict';
  var workspace = document.getElementById('adminOrderWorkspace');
  var ctx = window.XIUHUA_ORDERS_CONTEXT || document.body.dataset.context || '/xiuhua/';
  var dishNames={};
  function label(zh, ru) { return !workspace ? zh+' / '+ru : document.documentElement.lang === 'ru' ? ru : zh; }
  function bilingual(value) {
    var parts = value.split(' / ');
    return parts.length === 2 ? label(parts[0],parts[1]) : value;
  }
  var listEl = document.getElementById('xho-list');
  if (!listEl) return;
  var noticeEl = document.getElementById('xho-note');
  var searchEl = document.getElementById('xho-search');
  var statusEl = document.getElementById('xho-status');
  var page = 1, size = 20, total = 0, totalPage = 1, rows = [], busy = false;
  var STATUS = {'未支付':'待接单 / Ожидает принятия','已接单':'已接单 / Принят','制作中':'制作中 / Готовится','配送中':'配送中 / В пути','已完成':'已完成 / Завершён','已取消':'已取消 / Отменён','已支付':'旧版已支付 / Оплачен','已发货':'旧版已发货 / Отправлен','已退款':'已退款 / Возврат'};
  var PAY={'review':'付款待核对 / Требуется сверка','partially_refunded':'部分退款 / Частичный возврат','refunded':'已退款 / Возврат выполнен','succeeded':'测试已支付 / Тестовая оплата успешна','pending':'待付款 / Ожидает оплаты','creating':'创建付款中 / Создание платежа','canceled':'付款已取消 / Платёж отменён','waiting_for_capture':'待确认 / Ожидает подтверждения','not_started':'未创建在线付款 / Нет онлайн-оплаты','legacy_paid':'旧版已支付（未经核实） / Старый статус'};
  function token() {return sessionStorage.getItem('token') || '';}
  function validAdmin() {return token() && sessionStorage.getItem('accountTableName') === 'users';}
  function api(path, options) {
    var opts = options || {};
    opts.headers = Object.assign({'Accept':'application/json','Token':token()}, opts.headers || {});
    opts.cache = 'no-store';
    return fetch(ctx + path, opts).then(function (res) {
      if (res.status === 401) throw new Error('登录失效，请重新登录 / Сессия завершена');
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    }).then(function (res) {if (res.code !== 0) throw new Error(res.msg || '操作失败 / Ошибка'); return res;});
  }
  function msg(message, error) {noticeEl.textContent=message;noticeEl.hidden=false;noticeEl.classList.toggle('error',!!error);}
  function groupKey(row) {
    var id = String(row.orderid || row.id || '');
    return /^XH[0-9A-F]{32}[0-9]{2}$/i.test(id) ? id.substring(0, id.length-2).toUpperCase()+'|'+String(row.userid) : 'legacy:'+String(row.id);
  }
  function group(list) {
    var groups=[], index=Object.create(null);
    list.forEach(function (item) {
      var key=groupKey(item);
      if (!Object.prototype.hasOwnProperty.call(index,key)) {
        index[key]=groups.length;
        groups.push({key:key.indexOf('legacy:')===0?String(item.orderid||item.id):key.split('|')[0],paymentStatus:item.paymentStatus||'not_started',paymentAmount:item.paymentAmount,orderid:String(item.orderid||''),date:item.addtime||'',address:item.address||'',status:item.status||'',items:[],total:0,modern:/^XH[0-9A-F]{32}[0-9]{2}$/i.test(String(item.orderid||''))});
      }
      var current=groups[index[key]];
      current.items.push(item);
      // Each row's `total` is its line total, not a whole-checkout total.
      var v=Number(item.total);
      if (!Number.isFinite(v)) v=Number(item.price||0)*Number(item.buynumber||0);
      current.total+=Number.isFinite(v)?v:0;
      if (current.status!==item.status || current.paymentStatus!==(item.paymentStatus||'not_started')) current.mixed=true;
    });
    return groups;
  }
  function formatMoney(value) {return Number(value||0).toLocaleString('ru-RU',{minimumFractionDigits:2,maximumFractionDigits:2})+' ₽';}
  function el(tag,cls,text) {var n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=String(text);return n;}
  function updatePageInfo(grouped) {
    var pending=grouped.filter(function(g){return g.status==='未支付';}).length;
    var active=grouped.filter(function(g){return ['已接单','制作中','配送中','已发货'].indexOf(g.status)>=0;}).length;
    document.getElementById('xho-count-all').textContent=String(grouped.length);
    document.getElementById('xho-count-new').textContent=String(pending);
    document.getElementById('xho-count-active').textContent=String(active);
    document.getElementById('xho-page-info').textContent=label('第 '+page+' / '+totalPage+' 页 · 共 '+total+' 笔 · 每页 '+size,'Страница '+page+' из '+totalPage+' · Заказов: '+total+' · По '+size+' на странице');
    document.getElementById('xho-prev').disabled=busy||page<=1;
    document.getElementById('xho-next').disabled=busy||page>=totalPage;
  }
  var ACTIONS = {
    '未支付':[{name:'确认接单 / Принять',act:'accept',cls:'xho-primary'},{name:'取消订单',act:'cancel',cls:'xho-danger'}],
    '已接单':[{name:'开始制作 / Готовить',act:'prepare',cls:'xho-primary'},{name:'取消订单',act:'cancel',cls:'xho-danger'}],
    '制作中':[{name:'开始配送 / В пути',act:'dispatch',cls:'xho-primary'},{name:'取消订单',act:'cancel',cls:'xho-danger'}],
    '配送中':[{name:'订单完成 / Завершить',act:'complete',cls:'xho-primary'}]
  };
  function card(g) {
    var article=el('article','xho-card');
    var head=el('div','xho-card-head'),number=el('div','xho-order-number');
    number.appendChild(el('span','', label('订单','№')));
    var numberEl=el('strong','',g.key);numberEl.title=g.orderid;number.appendChild(numberEl);
    if(g.date)number.appendChild(el('time','',String(g.date)));
    head.appendChild(number);
    var pillClass=(['已接单','制作中','配送中','已发货'].indexOf(g.status)>=0?'active':g.status==='已完成'?'done':g.status==='已取消'?'cancel':'');
    head.appendChild(el('span','xho-pill '+pillClass,g.mixed?label('订单状态不一致','Статусы заказа расходятся'):(STATUS[g.status]?bilingual(STATUS[g.status]):g.status||'—')));
    article.appendChild(head);
    var pay=el('div','xho-payment-line');
    pay.appendChild(el('span','xho-pill '+(g.paymentStatus==='succeeded'?'done':''),g.mixed?label('付款与订单状态需核对','Проверьте статусы оплаты и заказа'):(PAY[g.paymentStatus]?bilingual(PAY[g.paymentStatus]):label('付款状态未知','Статус оплаты неизвестен'))));
    if(g.paymentAmount!=null)pay.appendChild(el('span','',' · '+label('原付款金额','Исходная сумма')+' '+formatMoney(g.paymentAmount)));
    article.appendChild(pay);
    var main=el('div','xho-card-main'),items=el('div','xho-items');
    g.items.forEach(function (it) {
      var line=el('div','xho-item');
      line.appendChild(el('span','xho-item-name',(workspace && dishNames[it.goodid]?.[XHLocale.lang])||it.goodname||label('菜品','Блюдо')));
      line.appendChild(el('span','xho-quantity','× '+String(it.buynumber||1)));
      line.appendChild(el('span','xho-item-price',formatMoney(it.total != null? it.total: Number(it.price||0)*Number(it.buynumber||1))));
      items.appendChild(line);
    });
    main.appendChild(items);
    var address=el('div','xho-address');address.appendChild(el('h3','', label('配送及联系人','Доставка и контакт')));address.appendChild(el('p','',workspace?XHLocale.orderAddress(g.address):g.address||'—'));main.appendChild(address);
    article.appendChild(main);
    var foot=el('div','xho-card-foot'),total=el('div','xho-total');total.appendChild(el('span','', label('菜品合计','Сумма')));total.appendChild(el('strong','',formatMoney(g.total)));foot.appendChild(total);
    var actions=el('div','xho-actions');
    var order=g.items[0];
    if (order.fulfillmentMode==='delivery' && order.paymentMode!=='legacy') {
      var fee=order.deliveryFee==null ? label('待核定','Уточняется') : formatMoney(order.deliveryFee);
      total.appendChild(el('small','',label('配送费','Доставка')+' · '+fee));
    }
    if(g.modern && !g.mixed) {
      (ACTIONS[g.status]||[]).forEach(function (a) {
        if (!order.paymentMode || order.paymentMode==='legacy') return;
        if (a.act==='cancel') {
          if (order.verifiedStatus!=='refunded' && (order.verifiedStatus!=='unpaid' || !['not_started','canceled'].includes(g.paymentStatus))) return;
        } else if (order.verifiedStatus!=='paid' && !(order.paymentMode==='offline' && order.verifiedStatus==='unpaid')) return;
        if (order.fulfillmentMode==='pickup' && a.act==='dispatch')
          a={name:'确认已自提 / Заказ выдан',act:'complete',cls:a.cls};
        var button=el('button','xho-btn '+a.cls,a.act==='cancel'?label('取消订单','Отменить заказ'):bilingual(a.name));button.type='button';
        button.disabled=busy;
        button.addEventListener('click',function(){transition(g,a.act);});
        actions.appendChild(button);
      });
    }
    if ((!order.paymentMode || order.paymentMode==='legacy') && g.status==='未支付') actions.appendChild(el('small','', label('旧版订单请人工核对','Старый заказ')));
    if (g.mixed) actions.appendChild(el('small','', label('请人工核对状态','Проверить вручную')));
    foot.appendChild(actions);article.appendChild(foot);return article;
  }
  function render() {
    var filtered=group(rows);
    var search=searchEl.value.trim().toLowerCase();
    var status=statusEl.value;
    // Filters are applied to whole groups on the server before pagination.
    listEl.textContent='';
    if (!filtered.length) listEl.appendChild(el('div','xho-empty',label('没有匹配的订单','Заказы не найдены')));
    filtered.forEach(function (g){listEl.appendChild(card(g));});
    updatePageInfo(group(rows));
  }
  var generation=0;
  function load() {
    var currentGeneration=++generation;
    if (!validAdmin()) {window.location.href=ctx+'jsp/login.jsp';return;}
    busy=true;listEl.textContent='';listEl.appendChild(el('div','xho-loading',label('读取订单中…','Загрузка заказов…')));
    updatePageInfo([]);
    api('orders/admin/payment-page?page='+page+'&limit='+size+'&filter='+encodeURIComponent(statusEl.value)+'&search='+encodeURIComponent(searchEl.value.trim())).then(function (res) {
      if(currentGeneration!==generation)return;
      var data=res.data||{};page=Number(data.currPage||page);
      rows=Array.isArray(data.list)?data.list:[];
      if(workspace && rows.length)XHLocale.dishNames().then(names=>{dishNames=names;if(!busy)render();});
      total=Number(data.total||0);
      totalPage=Math.max(1,Number(data.totalPage||Math.ceil(total/size)||1));
      busy=false;render();
    }).catch(function (err){if(currentGeneration!==generation)return;busy=false;listEl.textContent='';listEl.appendChild(el('div','xho-empty',label('订单读取失败','Ошибка загрузки')));msg(workspace?XHLocale.message(err.message):err.message,true);updatePageInfo([]);});
  }
  function transition(g, action) {
    if(busy)return;
    var prompts={accept:g.paymentStatus==='succeeded'?'确认接单？这仅是测试付款，不是真实收款。 / Принять тестовый заказ?':'确认接单？尚无已核实的在线付款。 / Принять без подтверждённой оплаты?',prepare:'开始制作这笔订单？',dispatch:'确认开始配送？此操作不会呼叫骑手。',complete:'确认订单已经完成？',cancel:'确认取消整笔订单？此操作不会自动退款。'};
    var russian = {prepare:'Начать готовить заказ?',dispatch:'Начать доставку? Курьер не будет вызван.',complete:'Завершить заказ?',cancel:'Отменить заказ? Автоматического возврата не будет.'};
    var prompt = prompts[action] || '确认操作？';
    if (!window.confirm(russian[action] ? label(prompt,russian[action]) : bilingual(prompt))) return;
    busy=true;document.querySelectorAll('.xho-actions button').forEach(function(b){b.disabled=true;});
    api('orders/admin/transition',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({orderid:g.orderid,action:action})})
      .then(function (response){msg(workspace ? label('订单状态已更新','Статус обновлён') : response.msg || '订单状态已更新 / Статус обновлён');busy=false;load();})
      .catch(function (error){busy=false;msg(error.message,true);render();});
  }
  document.getElementById('xho-refresh').addEventListener('click',function(){page=1;load();});
  document.getElementById('xho-prev').addEventListener('click',function(){if(page>1&&!busy){page--;load();}});
  document.getElementById('xho-next').addEventListener('click',function(){if(page<totalPage&&!busy){page++;load();}});
  var searchTimer;
  searchEl.addEventListener('input',function(){clearTimeout(searchTimer);searchTimer=setTimeout(function(){page=1;load();},300);});
  statusEl.addEventListener('change',function(){page=1;load();});
  function openOrders(query) {
    var params = new URLSearchParams(query);
    var filter = params.get('orderStatus');
    searchEl.value = (params.get('focus') || '').slice(0,120);
    statusEl.value = Array.from(statusEl.options).some(function(o){return o.value===filter;}) ? filter : 'all';
    noticeEl.hidden = true;
    page = 1;
    load();
  }
  if (workspace) {
    window.addEventListener('xiuhua:orders-open', function(event){openOrders(event.detail);});
    window.addEventListener('xiuhua:admin-locale', function(){if(!workspace.hidden&&!busy)render();});
  } else openOrders(location.search);
}());
