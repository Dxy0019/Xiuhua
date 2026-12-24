(function () {
  'use strict';
  const root = new URL('../', window.location.href);
  const preview = false;
  var menu = [];
  var cartItems = Object.create(null);
  var cartBusy = Object.create(null);
  var cartReady = false;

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
  function savedPicture(value) {
    return value && window.XiuhuaImages ? window.XiuhuaImages.saveUrl(value, root) : '';
  }

    function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = String(text);
    return node;
  }
  async function api(path, options) {
    var opts = options || {};
    opts.headers = Object.assign({'Accept': 'application/json'}, opts.headers || {});
    var token = localStorage.getItem('Token');
    if (token && token !== 'null') opts.headers.Token = token;
    var response = await fetch(new URL(path, root), opts);
    if (!response.ok) throw new Error('HTTP ' + response.status);
    var result = await response.json();
    if (result.code !== 0) {
      var err = new Error(result.msg || XHLocale.t('请求失败','Ошибка запроса'));
      err.code = result.code;
      throw err;
    }
    return result;
  }
  function countFor(item) {
    var entry = cartItems[String(item.id)];
    return entry ? Math.max(0, Number(entry.buynumber) || 0) : 0;
  }
  function paintCartControl(holder, item) {
    var quantity = countFor(item);
    var busy = !!cartBusy[String(item.id)];
    var stepper = el('div', 'cart-stepper');
    if (quantity > 0) {
      var minus = el('button', 'cart-round cart-decrease', '−');
      minus.type = 'button';
      minus.disabled = busy;
      minus.setAttribute('aria-label', XHLocale.t('减少一份: ','Уменьшить: ') + getName(item));
      minus.addEventListener('click', () => changeQuantity(item, -1));
      var amount = el('output', 'cart-count', quantity);
      stepper.append(minus, amount);
    }
    var plus = el('button', 'cart-round', '+');
    plus.type = 'button';
    plus.disabled = busy;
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
  function syncCartControls() {
    document.querySelectorAll('.cart-control[data-goodid]').forEach(function(holder) {
      var item = menu.find(function(dish) { return String(dish.id) === holder.dataset.goodid; });
      if (item) paintCartControl(holder, item);
    });
  }
  async function loadCart() {
    if (preview) return;
    var userId = localStorage.getItem('userid');
    var token = localStorage.getItem('Token');
    if (!userId || !token || token === 'null') {
      cartItems = Object.create(null);
      cartReady = true;
      syncCartControls();
      return;
    }
    var entries = [], page = 1, size = 100, total = null;
    while (page <= 50) {
      var result = await api('cart/list?userid=' + encodeURIComponent(userId) + '&tablename=xiaochixinxi&page=' + page + '&limit=' + size);
      var data = result.data || {};
      var batch = Array.isArray(data.list) ? data.list : [];
      if (page === 1 && Number.isFinite(Number(data.total))) total = Number(data.total);
      entries.push.apply(entries, batch);
      if (batch.length < size || (total !== null && entries.length >= total)) break;
      page += 1;
    }
    var next = Object.create(null);
    entries.forEach(function(entry) {
      if (String(entry.tablename) === 'xiaochixinxi' && entry.goodid != null) next[String(entry.goodid)] = entry;
    });
    cartItems = next;
    window.dispatchEvent(new CustomEvent('xiuhua:cart-loaded',{detail:entries}));
    cartReady = true;
    syncCartControls();
  }
  async function changeQuantity(item, delta) {
    if (preview) {
      showToast(XHLocale.t('这是离线预览，购物车需要启动网站。','Для заказа запустите сайт.'));
      return;
    }
    var userId = localStorage.getItem('userid'), token = localStorage.getItem('Token');
    if (!userId || !token || token === 'null') {
      showToast(XHLocale.t('请先登录。','Сначала войдите в аккаунт.'));
      setTimeout(function() { window.location.href = './pages/login/login.jsp'; }, 1100);
      return;
    }
    var id = String(item.id);
    if (cartBusy[id]) return;
    if (!cartReady) {
      try { await loadCart(); }
      catch (err) { showToast(XHLocale.t('购物车暂时无法连接，请重试。','Корзина недоступна.')); return; }
    }
    if (cartBusy[id]) return;
    var old = cartItems[id], next = Math.max(0, (old ? Number(old.buynumber) || 0 : 0) + delta);
    if (delta > 0 && ((Number(item.onelimittimes) > 0 && next > Number(item.onelimittimes)) ||
      (Number(item.alllimittimes) > 0 && next > Number(item.alllimittimes)))) {
      showToast(XHLocale.t('已达到购买数量限制。','Достигнут лимит заказа.'));
      return;
    }
    cartBusy[id] = true;
    syncCartControls();
    try {
      if (old && next === 0) {
        await api('cart/delete', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify([old.id])});
      } else if (old) {
        await api('cart/update', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(Object.assign({}, old, {buynumber:next}))});
      } else if (next > 0) {
        await api('cart/save', {method:'POST', headers:{'Content-Type':'application/json'},
          body:JSON.stringify({tablename:'xiaochixinxi',goodid:item.id,goodname:item.xiaochimingcheng,
            picture:savedPicture(item.meishitupian),userid:userId,buynumber:next,price:item.price,discountprice:0})});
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
        showToast(XHLocale.t('购物车更新失败，请重试。','Не удалось обновить корзину.'));
        console.error('Cart request failed', err);
        // A mutation may have succeeded while the refresh failed; refresh next time.
      }
    } finally {
      delete cartBusy[id];
      syncCartControls();
    }
  }


  function imageKeys(item) {
    let aliases = [];
    try {
      const parsed = JSON.parse(item.showcaseimagekeys || '[]');
      if (Array.isArray(parsed)) aliases = parsed.filter(key => typeof key === 'string');
    } catch (error) {
      console.warn('Invalid dish image names', item.id);
    }
    return [item.xiaochimingcheng, ...aliases].filter(Boolean);
  }

  let photoIndex;
  function readPhotoIndex() {
    if (!photoIndex) {
      photoIndex = fetch('./dish-images.jsp', {cache: 'no-store'})
        .then(response => response.ok ? response.json() : [])
        .then(files => {
          const index = new Map();
          for (const encoded of files) {
            const file = decodeURIComponent(encoded);
            const key = file.slice(0, file.lastIndexOf('.')).normalize('NFC');
            if (!index.has(key)) index.set(key, encoded);
          }
          return index;
        })
        .catch(() => new Map());
    }
    return photoIndex;
  }

  async function image(item) {
    if (item.meishitupian && window.XiuhuaImages) {
      const uploaded = window.XiuhuaImages.resolve(item.meishitupian, root);
      if (uploaded) return uploaded;
    }
    const files = await readPhotoIndex();
    for (const key of imageKeys(item)) {
      const file = files.get(key.normalize('NFC'));
      if (file) return './assets/dishes/' + file;
    }
    return null;
  }

  async function loadMenu() {
    try {
      const all = [];
      const limit = 100;
      for (let page = 1; ; page++) {
        const result = await api('xiaochixinxi/list?sort=id&order=asc&page=' + page + '&limit=' + limit, {cache: 'no-store'});
        const rows = result.data.list;
        all.push(...rows);
        if (rows.length < limit || all.length >= Number(result.data.total)) break;
      }
      menu = all.sort((a, b) => (a.showcaseorder ?? Infinity) - (b.showcaseorder ?? Infinity) || a.id - b.id);
      return menu;
    } catch (error) {
      const empty = document.getElementById('emptyResults');
      empty.textContent = XHLocale.t('菜单暂时无法加载','Меню временно недоступно');
      console.error('Menu request failed', error);
      return [];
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
  window.XiuhuaShowcase = {menu: loadMenu, image, imageKeys, openCart, bindCartControl, refreshCart:loadCart};
})();
