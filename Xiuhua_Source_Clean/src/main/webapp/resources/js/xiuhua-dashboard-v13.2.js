/* Dashboard presentation. The existing admin APIs own authorization and order transitions. */
(function () {
  'use strict';
  const body = document.getElementById('recentOrders');
  if (!body) return;
  const prefix = document.body.dataset.context || '/xiuhua/';
  const token = sessionStorage.getItem('token');
  if (!token || token === 'null' || sessionStorage.getItem('accountTableName') !== 'users') {
    location.replace(prefix + 'jsp/login.jsp');
    return;
  }

  const storedLocale = XHLocale.lang;
  let locale = storedLocale === 'ru' ? 'ru' : 'zh-CN';
  const text = (zh, ru) => locale === 'ru' ? ru : zh;
  const error = document.getElementById('dashboardError');
  const metrics = new Map();
  const transitions = new Set();
  let orders = null;
  let dishNames={};
  let ordersFailed = false;
  const staticLabels = [...document.querySelectorAll('[data-ru]')].map(el => [el, el.textContent.trim()]);
  const ariaLabels = [...document.querySelectorAll('[data-ru-aria]')].map(el => [el, el.getAttribute('aria-label')]);

  async function request(path, init = {}) {
    const headers = new Headers(init.headers);
    headers.set('Token', token);
    headers.set('Accept', 'application/json');
    const response = await fetch(prefix + path, {...init, headers, cache:'no-store'});
    const result = await response.json();
    if (response.status === 401 || result.code === 401) {
      location.replace(prefix + 'jsp/login.jsp');
      throw new Error('Session expired');
    }
    if (!response.ok || result.code !== 0) throw new Error('API error');
    return result;
  }

  function reportError() {
    error.hidden = false;
    error.textContent = text('部分数据未加载，请刷新页面。','Не удалось загрузить часть данных. Обновите страницу.');
  }

  function renderMetric(id, value) {
    document.getElementById(id).textContent = Number.isFinite(value) ? value.toLocaleString(locale) : '—';
  }

  async function showStat(id, path) {
    try {
      const result = await request(path);
      const n = Number(result.data?.total);
      metrics.set(id, n);
      renderMetric(id, n);
    } catch { reportError(); }
  }

  function group(lines) {
    const groups = new Map();
    for (const line of lines) {
      const orderId = String(line.orderid || '');
      const modern = /^XH[0-9A-F]{32}[0-9]{2}$/i.test(orderId);
      const key = modern ? orderId.slice(0, -2).toUpperCase() : orderId || String(line.id);
      const groupKey = modern ? key + '|' + line.userid : 'legacy:' + line.id;
      if (!groups.has(groupKey)) groups.set(groupKey, {key, first:line, lines:[], total:0});
      const group = groups.get(groupKey);
      group.lines.push(line);
      group.total += Number(line.total || 0);
    }
    return [...groups.values()].slice(0,6);
  }

  const orderLabels = {
    '未支付':['待接单','Ожидает принятия'], '已接单':['已接单','Принят'],
    '制作中':['制作中','Готовится'], '配送中':['配送中','В доставке'],
    '已完成':['已完成','Завершён'], '已取消':['已取消','Отменён'],
    '已支付':['已支付','Оплачен'], '已发货':['已发货','Отправлен'], '已退款':['已退款','Возврат оформлен']
  };
  const paymentLabels = {
    succeeded:['测试已支付','Тестовая оплата получена'], pending:['待付款','Ожидает оплаты'],
    canceled:['付款已取消','Оплата отменена'], creating:['创建付款中','Создание платежа'],
    waiting_for_capture:['待确认','Ожидает подтверждения'],
    legacy_paid:['旧版已支付（未经核实）','Отмечен оплаченным в старой версии'],
    not_started:['未创建在线付款','Онлайн-платёж не создан']
  };
  function cell(row, value, className) {
    const td = row.insertCell();
    td.textContent = value;
    if (className) td.className = className;
    return td;
  }

  const orderPage = 'orders/admin/payment-page';
  const ordersUrl = prefix + 'index.jsp?section=orders';
  const pendingPath = orderPage + '?page=1&limit=1&filter=' + encodeURIComponent('未支付');
  async function acceptOrder(orderId, payment, button) {
    if (transitions.has(orderId)) return;
    const message = payment === 'succeeded'
      ? text('确认接单？这仅是测试付款。','Принять заказ с тестовой оплатой?')
      : text('确认接单？尚无已核实的在线付款。','Принять заказ без подтверждённой оплаты?');
    if (!confirm(message)) return;
    transitions.add(orderId);
    button.disabled = true;
    try {
      await request('orders/admin/transition', {
        method:'POST', headers:{'Content-Type':'application/json'},
        body:JSON.stringify({orderid:orderId,action:'accept'})
      });
      await Promise.all([refresh(), showStat('statPending', pendingPath)]);
    } catch {
      alert(text('未能确认接单，请刷新后重试。','Не удалось принять заказ. Обновите страницу и повторите попытку.'));
    } finally {
      transitions.delete(orderId);
      if (button.isConnected) button.disabled = false;
      renderOrders();
    }
  }

  function renderOrders() {
    body.replaceChildren();
    if (!orders?.length) {
      const label = ordersFailed ? text('订单加载失败','Не удалось загрузить заказы')
        : orders ? text('暂无订单','Заказов пока нет') : text('正在读取订单…','Загрузка заказов…');
      cell(body.insertRow(), label, 'xiuhua-empty').colSpan = 5;
      return;
    }
    const money = new Intl.NumberFormat(locale,{style:'currency',currency:'RUB'});
    for (const group of orders) {
      const row = body.insertRow();
      const orderId = group.first.orderid || '';
      const link = document.createElement('a');
      link.href = ordersUrl + '&focus=' + encodeURIComponent(orderId);
      link.textContent = group.key;
      cell(row,'','xiuhua-order-number').append(link);
      cell(row,group.lines.map(line => dishNames[line.goodid]?.[XHLocale.lang] || line.goodname || text('菜品','Блюдо')).join(text('、',', ')));
      cell(row,money.format(group.total));
      const state = group.first.status;
      const mixed = group.lines.some(line => line.status !== state || line.paymentStatus !== group.first.paymentStatus);
      const stateLabel = orderLabels[state] || ['状态未知','Статус неизвестен'];
      const status = cell(row,text(...stateLabel),'xiuhua-status');
      if (['已接单','制作中','配送中','已完成'].includes(state)) status.classList.add('xiuhua-status-success');
      const payment = mixed ? 'unknown' : group.first.paymentStatus;
      const pay = document.createElement('small');
      pay.textContent = text(...(paymentLabels[payment] || ['付款状态未知','Статус оплаты неизвестен']));
      pay.style.display = 'block';
      status.append(pay);
      const action = cell(row,'');
            if (!mixed && group.lines.every(line => line.availableActions?.includes('accept'))) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'xiuhua-dashboard-accept';
        button.textContent = text('确认接单','Принять');
        button.disabled = transitions.has(orderId);
        button.addEventListener('click',() => acceptOrder(orderId,payment,button));
        action.append(button);
      } else {
        const manage = document.createElement('a');
        manage.href = ordersUrl;
        manage.textContent = text('管理 →','Открыть →');
        action.append(manage);
      }
    }
  }

  async function refresh() {
    try {
      const result = await request(orderPage + '?page=1&limit=6');
      orders = group(Array.isArray(result.data?.list) ? result.data.list : []);
      if(orders.length)XHLocale.dishNames().then(names=>{dishNames=names;renderOrders();});
      ordersFailed = false;
    } catch { orders = null; ordersFailed = true; reportError(); }
    renderOrders();
  }

  function renderLocale() {
    document.documentElement.lang = locale;
    document.title = text('运营总览 · 秀华餐厅','Обзор · Ресторан Сюхуа');
    for (const [el,zh] of staticLabels) el.textContent = text(zh,el.dataset.ru);
    for (const el of document.querySelectorAll('[data-ru-placeholder]')) el.placeholder = text('搜索订单',el.dataset.ruPlaceholder);
    for (const [el,zh] of ariaLabels) el.setAttribute('aria-label', text(zh,el.dataset.ruAria));
    for (const button of document.querySelectorAll('[data-locale]')) button.setAttribute('aria-pressed',String(button.dataset.locale === locale));
    const date = document.getElementById('dashboardDate');
    date.textContent = new Intl.DateTimeFormat(locale,{timeZone:'Europe/Moscow',dateStyle:'long'}).format(new Date());
    for (const [id,value] of metrics) renderMetric(id,value);
    if (!error.hidden) reportError();
    renderOrders();
  }

  document.getElementById('dashboardUser').textContent = sessionStorage.getItem('username') || '—';
  document.getElementById('dashboardLogout').addEventListener('click', async () => {
    try { await request('users/logout',{method:'POST'}); }
    finally { ['token','accountTableName','username','role'].forEach(key=>sessionStorage.removeItem(key)); location.assign(prefix + 'jsp/login.jsp'); }
  });
  for (const button of document.querySelectorAll('[data-locale]')) {
    button.addEventListener('click',() => {
      locale = button.dataset.locale;
      XHLocale.save(locale);
      renderLocale();
    });
  }
  renderLocale();
  showStat('statOrders',orderPage + '?page=1&limit=1');
  showStat('statPending',pendingPath);
  showStat('statCustomers','yonghu/page?page=1&limit=1');
  showStat('statDishes','xiaochixinxi/page?page=1&limit=1');
  refresh();
})();
