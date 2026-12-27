(function () {
  'use strict';

  // Pin a page to the account that opened it. Never replay a queued action
  // with credentials that were changed in another tab.
  function session() {
    const id = localStorage.getItem('userid');
    const token = localStorage.getItem('Token');
    const current = () => token === localStorage.getItem('Token') && id === localStorage.getItem('userid');
    function changed() {
      if (current()) return false;
      if (!document.documentElement.hidden) {
        document.documentElement.hidden = true;
        location.reload();
      }
      return true;
    }
    function check() {
      if (changed()) throw new Error('Account changed');
    }
    window.addEventListener('storage', event => {
      if (event.key === null || event.key === 'Token' || event.key === 'userid') changed();
    });
    window.addEventListener('pageshow', changed);
    return {id, signedIn:!!(id && token && token !== 'null'), check, changed};
  }

  function verifiedRows(page, account) {
    account.check();
    if (!Array.isArray(page?.list) || page.list.some(row =>
      String(row.userid) !== account.id || row.tablename !== 'xiaochixinxi' || !row.id || !row.goodid)) {
      throw new Error('Invalid cart response');
    }
    return page.list;
  }

  // A reconciliation read gets its own deadline even when the write timed out.
  const deadline = () => window.AbortSignal?.timeout?.(15000);

  async function read(api, account) {
    const rows = [];
    for (let index = 1; index <= 10; index++) {
      account.check();
      const page = await api('cart/list?page=' + index + '&limit=500', {cache:'no-store', signal:deadline()});
      const batch = verifiedRows(page, account);
      rows.push(...batch);
      if (rows.length >= page.total) return rows;
      if (!batch.length) break;
    }
    throw new Error('Incomplete cart');
  }

  function matches(rows, route, payload) {
    if (route === 'cart/delete') return payload.every(item => !rows.some(row => row.id === item.id));
    const updated = rows.find(row => payload.id ? row.id === payload.id : row.goodid === payload.goodid);
    return !!updated && Number(updated.buynumber) === payload.buynumber;
  }

  // The menu, dish dialog and drawer share one snapshot and one write lock.
  function create(api) {
    const account = session();
    const listeners = [];
    const state = {
      account, rows:[], busy:false, ready:false, error:null,
      refresh, mutate, subscribe(fn) { listeners.push(fn); fn(state); }
    };
    const get = async (path, options) => (await api(path, options)).data;
    let pending = null, invalidated = false;
    function publish() {
      for (const listener of listeners) listener(state);
    }
    function apply(rows) {
      state.rows = rows;
      state.ready = true;
      state.error = null;
    }
    function failure(error) {
      if (error.code === 401 || error.code === 403) state.rows = [];
      state.ready = false;
      state.error = error;
    }
    function notifyTabs() {
      try { localStorage.setItem('xiuhua_cart_refresh', String(Date.now())); } catch {}
    }
    async function run(action) {
      state.busy = true;
      publish();
      try {
        return await action();
      } finally {
        pending = null;
        state.busy = false;
        if (invalidated) {
          invalidated = false;
          refresh();
        } else publish();
      }
    }
    function refresh() {
      if (account.changed() || !account.signedIn) return;
      if (state.busy) return pending;
      pending = run(async () => {
        try { apply(await read(get, account)); }
        catch (error) { failure(error); }
      });
      return pending;
    }
    async function mutate(route, payload) {
      if (account.changed() || state.busy || !account.signedIn) return '';
      if (!state.ready) {
        await refresh();
        return XHLocale.t('请核对购物车后重试。','Проверьте корзину и повторите попытку.');
      }
      return run(async () => {
        let reply, rejected;
        try {
          reply = await api(route, {method:'POST', headers:{'Content-Type':'application/json'},
            signal:deadline(), body:JSON.stringify(payload)});
        } catch (error) { rejected = error; }
        if (account.changed()) return '';
        if (rejected?.code === 401 || rejected?.code === 403) {
          failure(rejected);
          return XHLocale.t('请重新登录。','Войдите снова.');
        }
        // Never repeat a POST on transport failure. Reconcile against a fresh
        // read, also supporting servers that return success without a snapshot.
        const denied = rejected && rejected.code >= 400 && rejected.code < 500;
        try {
          const page = reply?.data;
          const rows = Array.isArray(page?.list) && page.list.length === page.total
            ? verifiedRows(page, account) : await read(get, account);
          apply(rows);
        } catch (error) { failure(error); }
        if (!denied) notifyTabs();
        if (denied) return XHLocale.message(rejected.message);
        if (rejected && (!state.ready || !matches(state.rows, route, payload))) {
          return XHLocale.t('未收到修改确认，请核对购物车。','Изменение не подтверждено. Проверьте корзину.');
        }
        if (!state.ready) return XHLocale.t('已保存，请重新打开购物车核对。','Сохранено. Откройте корзину ещё раз.');
        return '';
      });
    }
    refresh();
    window.addEventListener('pageshow', event => { if (event.persisted) refresh(); });
    window.addEventListener('storage', event => {
      if (event.key !== 'xiuhua_cart_refresh') return;
      if (state.busy) invalidated = true;
      else refresh();
    });
    return state;
  }
  window.XiuhuaCart = {session, read, create};
})();
