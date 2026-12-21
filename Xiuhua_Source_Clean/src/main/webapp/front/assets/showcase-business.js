(function () {
  'use strict';
  const root = new URL('../', window.location.href);
  const preview = false;
  var menu = [];
  var cartItems = Object.create(null);
  var cartBusy = Object.create(null);
  var cartReady = false;

  function getName(item) {
    return item.russianname || item.xiaochimingcheng;
  }
  function showToast(message) {
    document.getElementById('showcaseCartStatus').textContent = message;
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
  function bilingualButton(cls, cn, ru, icon) {
    var btn = el('button', cls);
    btn.type = 'button';
    var label = el('span', 'action-label', cn);
    var sub = el('small', 'action-ru', ru);
    sub.lang = 'ru';
    label.appendChild(sub);
    btn.appendChild(label);
    if (icon) { var sign = el('span', 'action-icon', icon); sign.setAttribute('aria-hidden', 'true'); btn.appendChild(sign); }
    return btn;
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
      var err = new Error(result.msg || '请求失败 / Ошибка запроса');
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
    holder.replaceChildren();
    var id = String(item.id), quantity = countFor(item), busy = !!cartBusy[id];
    if (!quantity) {
      var add = bilingualButton('dish-add', '加入购物车', 'В корзину', '+');
      add.disabled = busy;
      add.setAttribute('aria-label', '加入购物车 / В корзину: ' + getName(item));
      add.addEventListener('click', function() { changeQuantity(item, 1); });
      holder.appendChild(add);
      return;
    }
    var stepper = el('div', 'cart-quantity-controls');
    stepper.setAttribute('role', 'group');
    stepper.setAttribute('aria-label', getName(item) + ' / Количество');
    var minus = el('button', 'cart-qty-btn cart-qty-minus', '−');
    minus.type = 'button'; minus.disabled = busy;
    minus.setAttribute('aria-label', '减少一份 / Уменьшить');
    minus.addEventListener('click', function() { changeQuantity(item, -1); });
    var amount = el('output', 'cart-qty-value', quantity);
    amount.setAttribute('aria-live', 'polite');
    var plus = el('button', 'cart-qty-btn cart-qty-plus', '+');
    plus.type = 'button'; plus.disabled = busy;
    plus.setAttribute('aria-label', '增加一份 / Увеличить');
    plus.addEventListener('click', function() { changeQuantity(item, 1); });
    stepper.append(minus, amount, plus);
    holder.appendChild(stepper);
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
    cartReady = true;
    syncCartControls();
  }
  async function changeQuantity(item, delta) {
    if (preview) {
      showToast('这是离线预览，购物车需要启动网站。 / Для заказа запустите сайт.');
      return;
    }
    var userId = localStorage.getItem('userid'), token = localStorage.getItem('Token');
    if (!userId || !token || token === 'null') {
      showToast('请先登录。 / Сначала войдите в аккаунт.');
      setTimeout(function() { window.location.href = './pages/login/login.jsp'; }, 1100);
      return;
    }
    var id = String(item.id);
    if (cartBusy[id]) return;
    if (!cartReady) {
      try { await loadCart(); }
      catch (err) { showToast('购物车暂时无法连接，请重试。 / Корзина недоступна.'); return; }
    }
    var old = cartItems[id], next = Math.max(0, (old ? Number(old.buynumber) || 0 : 0) + delta);
    if (delta > 0 && ((Number(item.onelimittimes) > 0 && next > Number(item.onelimittimes)) ||
      (Number(item.alllimittimes) > 0 && next > Number(item.alllimittimes)))) {
      showToast('已达到购买数量限制。 / Достигнут лимит заказа.');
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
      showToast(next === 0 ? '已移除菜品 / Блюдо удалено' : '购物车已更新 / Корзина обновлена');
    } catch (err) {
      if (err.code === 401) {
        showToast('登录已过期，请重新登录。 / Войдите снова.');
        setTimeout(function() { window.location.href = './pages/login/login.jsp'; }, 1100);
      } else {
        cartReady = false;
        showToast('购物车更新失败，请重试。 / Не удалось обновить корзину.');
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
      empty.textContent = 'Меню временно недоступно / 菜单暂时无法加载';
      console.error('Menu request failed', error);
      return [];
    }
  }

  function openCart(item) {
    if (window.XiuhuaAdminMenuMode) return;
    const holder = document.getElementById('showcaseCart');
    holder.dataset.goodid = String(item.id);
    showToast('');
    paintCartControl(holder, item);
    if (!cartReady) loadCart().catch(() => showToast('Не удалось загрузить корзину / 购物车暂时无法加载'));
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
  window.XiuhuaShowcase = {menu: loadMenu, image, imageKeys, openCart};
})();
