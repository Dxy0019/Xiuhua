(function () {
  'use strict';
  const { api, items } = XiuhuaShowcase;
  const cart = XiuhuaCart.create(api);
  let entries = new Map();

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
    let entry = entries.get(String(item.id));
    return entry ? Math.max(0, Number(entry.buynumber) || 0) : 0;
  }
  function paintCartControl(holder, item) {
    let quantity = countFor(item);
    let busy = cart.busy;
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
  function syncCartControls() {
    document.querySelectorAll('.cart-control[data-goodid]').forEach(function(holder) {
      const item = items.get(holder.dataset.goodid);
      if (item) paintCartControl(holder, item);
    });
  }
  async function changeQuantity(item, delta) {
    if (!cart.account.signedIn || cart.error?.code === 401) {
      showToast(XHLocale.t('请先登录。','Сначала войдите в аккаунт.'));
      setTimeout(() => { window.location.href = './pages/login/login.jsp'; }, 1100);
      return;
    }
    if (cart.busy) return;
    const entry = entries.get(String(item.id));
    const previous = countFor(item);
    const next = previous + delta;
    if (next < 0 || next > 99) return;
    if (!entry) {
      showToast(await cart.mutate('cart/save', {
        tablename:'xiaochixinxi',goodid:item.id,buynumber:next,expectedQuantity:0
      }));
    } else if (!next) {
      showToast(await cart.mutate('cart/delete', [{id:entry.id,expectedQuantity:previous}]));
    } else {
      showToast(await cart.mutate('cart/update', {
        id:entry.id,buynumber:next,expectedQuantity:previous
      }));
    }
  }

  function openCart(item) {
    if (window.XiuhuaAdminMenuMode) return;
    const holder = document.getElementById('showcaseCart');
    bindCartControl(holder, item);
    showToast('');
    if (!cart.ready) cart.refresh();
  }

  cart.subscribe(state => {
    entries = new Map(state.rows.map(row => [String(row.goodid),row]));
    syncCartControls();
  });
  Object.assign(XiuhuaShowcase, {openCart,bindCartControl,cart,showToast});
})();
