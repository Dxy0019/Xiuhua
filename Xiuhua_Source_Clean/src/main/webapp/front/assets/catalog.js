(function () {
  'use strict';
  const root = new URL('../',location.href);
  const items = new Map();
  async function api(path, options) {
    let opts = options || {};
    opts.headers = Object.assign({'Accept': 'application/json'}, opts.headers || {});
    let token = localStorage.getItem('Token');
    if (token && token !== 'null') opts.headers.Token = token;
    let response = await fetch(new URL(path, root), opts);
    if (!response.ok) {
      const error = new Error('HTTP ' + response.status);
      error.code = response.status;
      throw error;
    }
    let result = await response.json();
    if (result.code !== 0) {
      let err = new Error(result.msg || XHLocale.t('请求失败','Ошибка запроса'));
      err.code = result.code;
      throw err;
    }
    return result;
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
        const result = await api('menu/list?sort=id&order=asc&page=' + page + '&limit=' + limit, {cache: 'no-store'});
        const rows = result.data.list;
        all.push(...rows);
        if (rows.length < limit || all.length >= Number(result.data.total)) break;
      }
      const menu = all.sort((a, b) => (a.showcaseorder ?? Infinity) - (b.showcaseorder ?? Infinity) || a.id - b.id);
      for (const item of menu) items.set(String(item.id), item);
      return menu;
    } catch (error) {
      const empty = document.getElementById('emptyResults');
      empty.textContent = XHLocale.t('菜单暂时无法加载','Меню временно недоступно');
      console.error('Menu request failed', error);
      return [];
    }
  }
  window.XiuhuaShowcase = {api, menu:loadMenu, image, imageKeys, items};
})();
