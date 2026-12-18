/* XIUHUA V11: staff-only queue. UI only; API performs authorization and transitions. */
(function () {
  'use strict';
  var ctx = window.XIUHUA_ORDERS_CONTEXT || '/jspmh50w9/';
  var listEl = document.getElementById('xho-list');
  if (!listEl) return;
  var noticeEl = document.getElementById('xho-note');
  var searchEl = document.getElementById('xho-search');
  var statusEl = document.getElementById('xho-status');
  var page = 1, size = 100, total = 0, totalPage = 1, rows = [], busy = false;
  var STATUS = {'未支付':'待接单 · 未付款 / Ожидает','已接单':'已接单 / Принят','制作中':'制作中 / Готовится','配送中':'配送中 / В пути','已完成':'已完成 / Завершён','已取消':'已取消 / Отменён','已支付':'旧版已支付 / Оплачен','已发货':'旧版已发货 / Отправлен','已退款':'已退款 / Возврат'};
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
    return /^XH[0-9A-F]{32}[0-9]{2}$/i.test(id) ? id.substring(0, id.length-2).toUpperCase() : id;
  }
  function group(list) {
    var groups=[], index=Object.create(null);
    list.forEach(function (item) {
      var key=groupKey(item);
      if (!Object.prototype.hasOwnProperty.call(index,key)) {
        index[key]=groups.length;
        groups.push({key:key,orderid:String(item.orderid||''),date:item.addtime||'',address:item.address||'',status:item.status||'',items:[],total:0,modern:/^XH[0-9A-F]{32}[0-9]{2}$/i.test(String(item.orderid||''))});
      }
      var current=groups[index[key]];
      current.items.push(item);
      // Each row's `total` is its line total, not a whole-checkout total.
      var v=Number(item.total);
      if (!Number.isFinite(v)) v=Number(item.price||0)*Number(item.buynumber||0);
      current.total+=Number.isFinite(v)?v:0;
      if (current.status!==item.status) current.mixed=true;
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
    document.getElementById('xho-page-info').textContent='第 '+page+' / '+totalPage+' 页 · 数据库 '+total+' 条菜品明细 / '+size+' 条每页';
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
    number.appendChild(el('span','', '订单 / №'));
    var numberEl=el('strong','',g.key);numberEl.title=g.orderid;number.appendChild(numberEl);
    if(g.date)number.appendChild(el('time','',String(g.date)));
    head.appendChild(number);
    var pillClass=(['已接单','制作中','配送中','已发货'].indexOf(g.status)>=0?'active':g.status==='已完成'?'done':g.status==='已取消'?'cancel':'');
    head.appendChild(el('span','xho-pill '+pillClass,g.mixed?'订单状态不一致':(STATUS[g.status]||g.status||'—')));
    article.appendChild(head);
    var main=el('div','xho-card-main'),items=el('div','xho-items');
    g.items.forEach(function (it) {
      var line=el('div','xho-item');
      line.appendChild(el('span','xho-item-name',it.goodname||'菜品 / Блюдо'));
      line.appendChild(el('span','xho-quantity','× '+String(it.buynumber||1)));
      line.appendChild(el('span','xho-item-price',formatMoney(it.total != null? it.total: Number(it.price||0)*Number(it.buynumber||1))));
      items.appendChild(line);
    });
    main.appendChild(items);
    var address=el('div','xho-address');address.appendChild(el('h3','', '配送及联系人 / Доставка и контакт'));address.appendChild(el('p','',g.address||'—'));main.appendChild(address);
    article.appendChild(main);
    var foot=el('div','xho-card-foot'),total=el('div','xho-total');total.appendChild(el('span','', '菜品合计 / Сумма'));total.appendChild(el('strong','',formatMoney(g.total)));foot.appendChild(total);
    var actions=el('div','xho-actions');
    if(g.modern && !g.mixed) {
      (ACTIONS[g.status]||[]).forEach(function (a) {
        var button=el('button','xho-btn '+a.cls,a.name);button.type='button';
        button.disabled=busy;
        button.addEventListener('click',function(){transition(g,a.act);});
        actions.appendChild(button);
      });
    }
    if (!g.modern && g.status==='未支付') actions.appendChild(el('small','', '旧版订单请人工核对 / Старый заказ'));
    if (g.mixed) actions.appendChild(el('small','', '请人工核对状态 / Проверить вручную'));
    foot.appendChild(actions);article.appendChild(foot);return article;
  }
  function render() {
    var filtered=group(rows);
    var search=searchEl.value.trim().toLowerCase();
    var status=statusEl.value;
    if (status!=='all') filtered=filtered.filter(function (g){return g.status===status;});
    if (search) filtered=filtered.filter(function (g){return (g.key+' '+g.orderid+' '+g.address+' '+g.items.map(function(i){return i.goodname;}).join(' ')).toLowerCase().indexOf(search)!==-1;});
    listEl.textContent='';
    if (!filtered.length) listEl.appendChild(el('div','xho-empty','没有匹配的订单 / Заказы не найдены'));
    filtered.forEach(function (g){listEl.appendChild(card(g));});
    updatePageInfo(group(rows));
  }
  function load() {
    if (!validAdmin()) {window.location.href=ctx+'jsp/login.jsp';return;}
    busy=true;listEl.textContent='';listEl.appendChild(el('div','xho-loading','读取订单中… / Загрузка заказов…'));
    updatePageInfo([]);
    api('orders/page?page='+page+'&limit='+size+'&sort=addtime&order=desc').then(function (res) {
      var data=res.data||{};
      rows=Array.isArray(data.list)?data.list:[];
      total=Number(data.total||0);
      totalPage=Math.max(1,Number(data.totalPage||Math.ceil(total/size)||1));
      busy=false;render();
    }).catch(function (err){busy=false;listEl.textContent='';listEl.appendChild(el('div','xho-empty','订单读取失败 / Ошибка загрузки'));msg(err.message,true);updatePageInfo([]);});
  }
  function transition(g, action) {
    if(busy)return;
    var prompts={accept:'确认接单？订单仍为未付款状态。\nПринять заказ? Оплата не подтверждается.',prepare:'开始制作这笔订单？',dispatch:'确认开始配送？此操作不会呼叫骑手。',complete:'确认订单已经完成？',cancel:'确认取消整笔订单？此操作不会自动退款。'};
    if(!window.confirm(prompts[action]||'确认操作？'))return;
    busy=true;document.querySelectorAll('.xho-actions button').forEach(function(b){b.disabled=true;});
    api('orders/admin/transition',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({orderid:g.orderid,action:action})})
      .then(function (response){msg(response.msg||'订单状态已更新 / Статус обновлён');busy=false;load();})
      .catch(function (error){busy=false;msg(error.message,true);render();});
  }
  document.getElementById('xho-refresh').addEventListener('click',function(){page=1;load();});
  document.getElementById('xho-prev').addEventListener('click',function(){if(page>1&&!busy){page--;load();}});
  document.getElementById('xho-next').addEventListener('click',function(){if(page<totalPage&&!busy){page++;load();}});
  searchEl.addEventListener('input',render);
  statusEl.addEventListener('change',render);
  var fromURL=new URLSearchParams(location.search).get('orderStatus');
  if (fromURL && Array.from(statusEl.options).some(function(o){return o.value===fromURL;})) statusEl.value=fromURL;
  load();
}());
