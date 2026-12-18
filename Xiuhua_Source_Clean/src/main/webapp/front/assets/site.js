(function () {
  'use strict';
  var cfg = window.RESTAURANT_BRAND || {};
  var preview = document.body.dataset.preview === 'true' || window.location.protocol === 'file:';
  var root = new URL('../', window.location.href);
  var menu = [];
  var cartItems = Object.create(null);
  var cartBusy = Object.create(null);
  var cartReady = false;
  var toastTimer;
  var demoPhotos = [1, 2, 3, 4, 5, 6].map(function(n) { return '../upload/xiaochixinxi_meishitupian' + n + '.jpg'; });
  var demoMenu = demoPhotos.map(function(photo, i) {
    return {id:i + 21, xiaochimingcheng:'演示菜品 ' + String(i + 1).padStart(2, '0'), jianjie:'示例介绍，正式使用时显示餐厅菜品信息。', meishitupian:photo, price:99.9};
  });

  function byId(id) { return document.getElementById(id); }
  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = String(text);
    return node;
  }
  function showToast(message) {
    var toast = byId('toast');
    toast.textContent = message;
    toast.classList.add('visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function() { toast.classList.remove('visible'); }, 3700);
  }
  function imageSrc(value) {
    if (window.XiuhuaImages) return window.XiuhuaImages.resolve(value, root) || new URL('upload/xiaochixinxi_meishitupian1.jpg', root).href;
    // Older preview.html still loads site.js without cart-images.js.
    var text = String(value || '').split(',')[0];
    var match = text.match(/(?:^|\/)upload\/([^/?#]+)/);
    return match ? new URL('upload/' + match[1], root).href : demoPhotos[0];
  }
  function savedPicture(value) { return window.XiuhuaImages ? window.XiuhuaImages.saveUrl(value, root) : imageSrc(value); }
  function money(value) {
    var n = Number(value);
    if (!Number.isFinite(n)) return '—';
    return n.toLocaleString('ru-RU', {minimumFractionDigits: 2, maximumFractionDigits: 2}) + ' ₽';
  }
  function cleanDescription(item) {
    var value = String(item.jianjie || '').replace(/<[^>]+>/g, '').trim();
    return value && !/^简介\d+$/.test(value) ? value : '更多菜品信息，请咨询餐厅。 / Подробности уточняйте в ресторане.';
  }
  function getName(item) {
    var value = String(item.xiaochimingcheng || '').trim();
    return value && !/^菜品名称\d+$/.test(value) ? value : (value ? '演示 · ' + value : '未命名菜品 / Блюдо');
  }
  function russianDishCount(n) {
    var mod100 = n % 100, mod10 = n % 10;
    if (mod100 >= 11 && mod100 <= 14) return 'блюд';
    if (mod10 === 1) return 'блюдо';
    if (mod10 >= 2 && mod10 <= 4) return 'блюда';
    return 'блюд';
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
  function openDish(item) {
    var dialog = byId('dishDialog');
    if (!dialog || typeof dialog.showModal !== 'function') {
      window.location.href = './pages/xiaochixinxi/detail.jsp?id=' + encodeURIComponent(item.id);
      return;
    }
    byId('dialogTitle').textContent = getName(item);
    byId('dialogDescription').textContent = cleanDescription(item);
    byId('dialogPrice').textContent = money(item.price);
    var img = byId('dialogImage');
    img.src = imageSrc(item.meishitupian);
    img.alt = getName(item);
    img.onerror = function() { this.onerror = null; this.src = demoPhotos[0]; };
    var holder = byId('dialogCartControl');
    holder.dataset.goodid = String(item.id);
    holder.replaceChildren();
    paintCartControl(holder, item);
    dialog.showModal();
  }
  function renderMenu() {
    var target = byId('menuList');
    target.replaceChildren();
    byId('menuCount').textContent = '共 ' + menu.length + ' 道菜 / ' + menu.length + ' ' + russianDishCount(menu.length);
    if (!menu.length) {
      target.appendChild(el('div', 'menu-state', '菜单暂时为空 / Меню пока пусто.'));
      return;
    }
    menu.forEach(function(item, i) {
      var card = el('article', 'dish-card');
      card.style.setProperty('--item-delay', Math.min(i, 8) * 55 + 'ms');
      var photoButton = el('button', 'dish-photo');
      photoButton.type = 'button';
      photoButton.setAttribute('aria-label', '查看菜品 / Подробнее: ' + getName(item));
      var photo = el('img');
      photo.src = imageSrc(item.meishitupian);
      photo.alt = getName(item);
      photo.loading = i < 2 ? 'eager' : 'lazy';
      photo.onerror = function() { this.onerror = null; this.src = demoPhotos[0]; };
      photoButton.appendChild(photo);
      var photoCta = el('span', 'dish-photo-cta');
      var photoCtaText = el('span', 'dish-photo-cta-text', '查看菜品');
      var photoCtaRu = el('small', '', 'Подробнее');
      photoCtaRu.lang = 'ru';
      photoCtaText.appendChild(photoCtaRu);
      photoCta.append(photoCtaText, el('span', 'dish-photo-cta-arrow', '↗'));
      photoButton.appendChild(photoCta);
      photoButton.addEventListener('click', function() { openDish(item); });
      var body = el('div', 'dish-body');
      var titleRow = el('div', 'dish-title-row');
      var name = el('h3', 'dish-name', getName(item));
      var price = el('span', 'dish-price', money(item.price));
      titleRow.append(name, price);
      body.appendChild(titleRow);
      body.appendChild(el('p', 'dish-description', cleanDescription(item)));
      var actions = el('div', 'dish-actions');
      var details = bilingualButton('dish-detail', '查看详情', 'Подробнее', '↗');
      details.addEventListener('click', function() { openDish(item); });
      var holder = el('div', 'cart-control');
      holder.dataset.goodid = String(item.id);
      paintCartControl(holder, item);
      actions.append(details, holder);
      body.appendChild(actions);
      card.append(photoButton, body);
      target.appendChild(card);
    });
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
        showToast('购物车更新失败，请重试。 / Не удалось обновить корзину.');
        console.error('Cart request failed', err);
        // A mutation may have succeeded while the refresh failed; refresh next time.
      }
    } finally {
      delete cartBusy[id];
      syncCartControls();
    }
  }
  async function loadMenu() {
    if (preview) {
      menu = demoMenu;
      renderMenu();
      byId('menuHint').textContent = '演示菜品和价格，仅供查看页面效果。 / Демонстрационные блюда и цены.';
      return;
    }
    try {
      var all = [], page = 1, size = 100, total = null;
      while (page <= 50) {
        var result = await api('xiaochixinxi/list?page=' + page + '&limit=' + size);
        var data = result.data || {};
        var items = Array.isArray(data.list) ? data.list : [];
        if (page === 1 && Number.isFinite(Number(data.total))) total = Number(data.total);
        all.push.apply(all, items);
        if (!items.length || items.length < size || (total !== null && all.length >= total)) break;
        page += 1;
      }
      menu = all;
      renderMenu();
    } catch (err) {
      byId('menuList').replaceChildren(el('div', 'menu-state', '菜单暂时无法加载，请稍后刷新。 / Не удалось загрузить меню. Обновите страницу позже.'));
      byId('menuCount').textContent = '菜单 / Меню';
      console.error('Menu request failed', err);
    }
  }

  // Site photos are separate from menu photos. Docker uploads are stored in a persistent volume.
  async function loadSiteMedia() {
    if (preview) return; // file:// preview uses the bundled defaults.
    try {
      var response = await fetch(new URL('site-media/manifest', root), {cache:'no-store'});
      if (!response.ok) return;
      var payload = await response.json();
      if (payload.code !== 0 || !payload.data || !Array.isArray(payload.data.slots)) return;
      payload.data.slots.forEach(function(slot) {
        if (!slot || !slot.key || !slot.imageUrl) return;
        var url = new URL(slot.imageUrl, window.location.origin);
        if (url.origin !== window.location.origin) return;
        url.searchParams.set('v', String(slot.updatedAt || 'default'));
        if (slot.key === 'hero') {
          var hero = document.querySelector('.hero-image');
          if (hero) hero.style.backgroundImage = 'url(' + JSON.stringify(url.href) + ')';
        } else if (slot.key === 'logo') {
          document.querySelectorAll('.brand-logo').forEach(function(img) { img.src = url.href; });
          var favicon = document.querySelector('link[rel="icon"]');
          if (favicon) favicon.href = url.href;
        } else {
          var image = document.querySelector('[data-site-image="' + slot.key + '"]');
          if (image) image.src = url.href;
        }
      });
    } catch (err) { console.warn('Site images: bundled defaults are being used.', err); }
  }

  async function initAccount() {
    var link = byId('accountLink');
    var logout = byId('accountLogout');
    if (!link || !logout) return;
    var token = localStorage.getItem('Token');
    if (!token || token === 'null' || localStorage.getItem('userTable') !== 'yonghu') return;
    try {
      var result = await api('yonghu/session');
      if (!result.data || !result.data.id) return;
      byId('accountLabel').textContent = '个人中心';
      byId('accountSub').textContent = 'Личный кабинет';
      link.href = './pages/yonghu/center.jsp';
      logout.hidden = false;
      logout.addEventListener('click', async function () {
        logout.disabled = true;
        try { await api('yonghu/logout', {method:'POST'}); }
        catch (e) { console.warn('Logout request failed', e); }
        ['Token','role','userTable','sessionTable','adminName','userid'].forEach(function(k){ localStorage.removeItem(k); });
        window.location.href = './index.jsp';
      });
    } catch (e) {
      if (e.code === 401) {
        ['Token','role','userTable','sessionTable','adminName','userid'].forEach(function(k){ localStorage.removeItem(k); });
      }
    }
  }

  function init() {
    document.querySelectorAll('[data-brand="name"]').forEach(function(node) { node.textContent = cfg.name || '秀华餐厅'; });
    document.querySelectorAll('[data-brand="subname"]').forEach(function(node) { node.textContent = cfg.subname || 'Xiuhua Restaurant'; });
    byId('year').textContent = new Date().getFullYear();
    loadSiteMedia();
    initAccount();
    var toggle = document.querySelector('.mobile-menu-toggle');
    var nav = byId('mainNav');
    toggle.addEventListener('click', function() {
      var opened = nav.classList.toggle('open');
      toggle.setAttribute('aria-expanded', String(opened));
    });
    nav.querySelectorAll('a').forEach(function(link) {
      link.addEventListener('click', function() { nav.classList.remove('open'); toggle.setAttribute('aria-expanded', 'false'); });
    });
    var dialog = byId('dishDialog');
    byId('dialogClose').addEventListener('click', function() { dialog.close(); });
    dialog.addEventListener('click', function(event) { if (event.target === dialog) dialog.close(); });
    if ('IntersectionObserver' in window) {
      var observer = new IntersectionObserver(function(entries) {
        entries.forEach(function(entry) { if (entry.isIntersecting) { entry.target.classList.add('visible'); observer.unobserve(entry.target); } });
      }, {threshold:.07,rootMargin:'0px 0px -25px 0px'});
      document.querySelectorAll('.reveal').forEach(function(node) { observer.observe(node); });
    } else {
      document.querySelectorAll('.reveal').forEach(function(node) { node.classList.add('visible'); });
    }
    loadMenu();
    loadCart().catch(function(err) { console.warn('Cart preload failed', err); });
    window.addEventListener('pageshow', function(event) {
      if (event.persisted) loadCart().catch(function(err) { console.warn('Cart reload failed', err); });
    });
    window.addEventListener('storage', function(event) {
      if (event.key === 'xiuhua_cart_refresh') loadCart().catch(function(err) { console.warn('Cart sync failed', err); });
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
