(function () {
  'use strict';
  const { api, items } = XiuhuaShowcase;
  let requestVersion = 0;
  let pendingRead;
  let cartItems = Object.create(null);
  let cartBusy = Object.create(null);
  let cartReady = false;

  function getName(item) {
    return XHLocale.t(item.xiaochimingcheng,item.russianname || item.xiaochimingcheng);
  }
  let statusTimer;
  function showToast(message) {
    const inDialog = document.getElementById('dishDialog').open;
    document.getElementById('showcaseCartStatus').textContent = inDialog ? message : '';
    const status = document.getElementById('menuCartStatus');
    status.textContent = inDialog ? '' : message;
    clearTimeout(statusTimer);
    statusTimer = setTimeout(() => { status.textContent = ''; }, 2500);
  }
  function el(tag, cls, text) {
    let node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = String(text);
    return node;
  }
  function countFor(item) {
    let entry = cartItems[String(item.id)];
    return entry ? Math.max(0, Number(entry.buynumber) || 0) : 0;
  }
  function paintCartControl(holder, item) {
    let quantity = countFor(item);
    let busy = !!cartBusy[String(item.id)];
    let stepper = el('div', 'cart-stepper');
    if (quantity > 0) {
      let minus = el('button', 'cart-round cart-decrease', '−');
      minus.type = 'button';
      minus.disabled = busy;
      minus.setAttribute('aria-label', XHLocale.t('减少一份: ','Уменьшить: ') + getName(item));
      minus.addEventListener('click', () => changeQuantity(item, -1));
      let amount = el('output', 'cart-count', quantity);
      stepper.append(minus, amount);
    }
    let plus = el('button', 'cart-round', '+');
    plus.type = 'button';
    plus.disabled = busy || quantity >= 99;
    plus.setAttribute('aria-label', XHLocale.t('添加一份: ','Добавить: ') + getName(item));
    plus.addEventListener('click', () => changeQuantity(item, 1));
    stepper.appendChild(plus);
    holder.replaceChildren(stepper);
  }
  function bindCartControl(holder, item) {
    if (window.XiuhuaAdminMenuMode) return;
    holder.dataset.goodid = String(item.id);
    paintCartControl(holder, item);
  }
  function syncCartControls(changedId) {
    document.querySelectorAll('.cart-control[data-goodid]').forEach(function(holder) {
      const item = items.get(holder.dataset.goodid);
      if (item && (!changedId || changedId === holder.dataset.goodid)) paintCartControl(holder, item);
    });
  }
  function loadCart() {
    pendingRead = readCart();
    return pendingRead;
  }
  async function readCart() {
    const version = ++requestVersion;
    let userId = localStorage.getItem('userid');
    let token = localStorage.getItem('Token');
    if (!userId || !token || token === 'null') {
      cartItems = Object.create(null);
      cartReady = true;
      syncCartControls();
      return;
    }
    const entries = [], size = 100;
    let page = 1, total = null;
    while (page <= 50) {
      let result = await api('cart/list?userid=' + encodeURIComponent(userId) + '&tablename=xiaochixinxi&page=' + page + '&limit=' + size);
      let data = result.data || {};
      let batch = Array.isArray(data.list) ? data.list : [];
      if (page === 1 && Number.isFinite(Number(data.total))) total = Number(data.total);
      entries.push.apply(entries, batch);
      if (batch.length < size || (total !== null && entries.length >= total)) break;
      page += 1;
    }
    let next = Object.create(null);
    entries.forEach(function(entry) {
      if (String(entry.tablename) === 'xiaochixinxi' && entry.goodid != null) next[String(entry.goodid)] = entry;
    });
    if (version !== requestVersion) return pendingRead;
    if (token !== localStorage.getItem('Token')) return;
    cartItems = next;
    window.dispatchEvent(new CustomEvent('xiuhua:cart-loaded',{detail:entries}));
    cartReady = true;
    syncCartControls();
    return entries;
  }
  async function changeQuantity(item, delta) {
    let userId = localStorage.getItem('userid'), token = localStorage.getItem('Token');
    if (!userId || !token || token === 'null') {
      showToast(XHLocale.t('请先登录。','Сначала войдите в аккаунт.'));
      setTimeout(function() { window.location.href = './pages/login/login.jsp'; }, 1100);
      return;
    }
    let id = String(item.id);
    if (cartBusy[id]) return;
    if (!cartReady) {
      try { await loadCart(); }
      catch (err) { showToast(XHLocale.t('购物车暂时无法连接，请重试。','Корзина недоступна.')); return; }
    }
    if (cartBusy[id]) return;
    let old = cartItems[id], next = Math.max(0, (old ? Number(old.buynumber) || 0 : 0) + delta);
    if (delta > 0 && next > 99) {
      showToast(XHLocale.t('每种菜最多 99 份。','Не более 99 порций.'));
      return;
    }
    cartBusy[id] = true;
    syncCartControls(id);
    try {
      if (old && next === 0) {
        await api('cart/delete', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify([{id:old.id,expectedQuantity:Number(old.buynumber)}])});
      } else if (old) {
        await api('cart/update', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({id:old.id,buynumber:next,expectedQuantity:Number(old.buynumber)})});
      } else if (next > 0) {
        await api('cart/save', {method:'POST', headers:{'Content-Type':'application/json'},
          body:JSON.stringify({tablename:'xiaochixinxi',goodid:item.id,buynumber:next})});
      }
      await loadCart();
      localStorage.setItem('xiuhua_cart_refresh', String(Date.now()));
      showToast('');
    } catch (err) {
      if (err.code === 401) {
        showToast(XHLocale.t('登录已过期，请重新登录。','Войдите снова.'));
        setTimeout(function() { window.location.href = './pages/login/login.jsp'; }, 1100);
      } else {
        cartReady = false;
        showToast(err.code === 409 || err.code === 400 ? XHLocale.message(err.message)
          : XHLocale.t('购物车更新失败，请重试。','Не удалось обновить корзину.'));
        try { await loadCart(); } catch { cartReady = false; }
      }
    } finally {
      delete cartBusy[id];
      syncCartControls(id);
    }
  }

  function openCart(item) {
    if (window.XiuhuaAdminMenuMode) return;
    const holder = document.getElementById('showcaseCart');
    bindCartControl(holder, item);
    showToast('');
    if (!cartReady) loadCart().catch(() => showToast(XHLocale.t('购物车暂时无法加载','Не удалось загрузить корзину')));
  }

  if (!window.XiuhuaAdminMenuMode) {
  window.addEventListener('pageshow', () => {
    cartReady = false;
    loadCart().catch(error => console.warn('Cart refresh failed', error));
  });
  window.addEventListener('storage', event => {
    if (event.key === 'xiuhua_cart_refresh' || event.key === 'Token') {
      cartReady = false;
      loadCart().catch(error => console.warn('Cart refresh failed', error));
    }
  });
  }
  Object.assign(XiuhuaShowcase, {openCart,bindCartControl,refreshCart:loadCart,showToast});
})();
