(function () {
  'use strict';
  const guestKey = 'xiuhua_favorite_dishes';
  const changeKey = 'xiuhua_saved_dishes_changed';
  function valid(id) { return /^[1-9]\d*$/.test(String(id)) && Number.isSafeInteger(Number(id)); }
  function stored(key) {
    try {
      const values = JSON.parse(localStorage.getItem(key) || '[]');
      return Array.isArray(values) ? values.filter(valid).map(String) : [];
    } catch (e) { return []; }
  }
  function session() {
    const token = localStorage.getItem('Token');
    const id = localStorage.getItem('userid');
    return token && token !== 'null' && localStorage.getItem('sessionTable') === 'yonghu' && valid(id)
      ? {id,token} : {id:'',token:''};
  }
  function create(root, hooks) {
    const ids = new Set(session().id ? [] : stored(guestKey));
    const endpoint = new URL('storeup/dishes',root);
    let queue = Promise.resolve(), subscribed = false, owner = session().id;

    function display(rows, guest) {
      ids.clear();
      for (const id of guest || rows.map(row=>String(row.refid))) ids.add(id);
      hooks.onChange(rows);
    }
    function failed() {
      hooks.onError(window.XHLocale.t('收藏同步失败，请重试','Не удалось синхронизировать избранное'));
    }
    async function request(actor, body) {
      const options = {headers:{Token:actor.token}, cache:'no-store', redirect:'error'};
      if (body) {
        options.method = 'POST';
        options.headers['Content-Type'] = 'application/json';
        options.body = JSON.stringify(body);
      }
      const response = await fetch(endpoint, options);
      if (!response.ok) throw new Error('Favorites request failed');
      const result = await response.json();
      if (result.code !== 0 || !Array.isArray(result.data)) throw new Error('Invalid favorites');
      return result.data;
    }
    function enqueue(work) {
      const actor = session();
      if (owner !== actor.id) { owner = actor.id; display([]); }
      queue = queue.then(async () => {
        if (actor.token !== session().token) return;
        try { await work(actor); }
        catch (e) { if (actor.token === session().token) failed(); }
      });
      return queue;
    }
    async function synchronize(actor) {
      if (!actor.id) return display([], stored(guestKey));
      // A failed import stays with the first account. Only delete the pending copy after acknowledgement.
      const pendingKey = guestKey+'.pending.'+actor.id;
      const guest = stored(guestKey);
      const pending = Array.from(new Set(stored(pendingKey).concat(guest)));
      if (guest.length) {
        localStorage.setItem(pendingKey, JSON.stringify(pending));
        localStorage.removeItem(guestKey);
      }
      let rows;
      for (let i=0;i<pending.length;i+=500) {
        rows = await request(actor,{ids:pending.slice(i,i+500).map(Number),saved:true});
      }
      if (!pending.length) rows = await request(actor);
      else {
        localStorage.removeItem(pendingKey);
        localStorage.setItem(changeKey, actor.id+':'+Date.now());
      }
      if (actor.token === session().token) display(rows);
    }
    function refresh() { return enqueue(synchronize); }
    function change(id, desired) {
      id=String(id);
      if (!valid(id)) return Promise.resolve();
      return enqueue(async actor => {
        if (!actor.id) {
          const values=new Set(stored(guestKey));
          if (desired === false || (desired === undefined && values.has(id))) values.delete(id);
          else values.add(id);
          localStorage.setItem(guestKey, JSON.stringify([...values]));
          display([], values);
          return;
        }
        const saved=desired === undefined ? !ids.has(id) : desired;
        const rows=await request(actor,{ids:[Number(id)],saved});
        if (actor.token !== session().token) return;
        display(rows);
        localStorage.setItem(changeKey, actor.id+':'+Date.now());
        if (saved && !ids.has(id)) failed();
      });
    }
    function start() {
      if (!subscribed) {
        subscribed = true;
        window.addEventListener('storage', event => {
          if ([null,'Token','sessionTable','userid',guestKey,changeKey].includes(event.key)) refresh();
        });
        window.addEventListener('pageshow', event => { if (event.persisted) refresh(); });
      }
      return refresh();
    }
    return {ids,start,refresh,toggle:id=>change(id),remove:id=>change(id,false)};
  }
  window.XiuhuaFavorites = {create};
})();
