(function () {
  'use strict';
  const root = new URL(document.body.dataset.context || '../', location.href);
  const items = new Map();
  async function api(path, options = {}) {
    const headers = new Headers(options.headers);
    headers.set('Accept', 'application/json');
    const token = window.XiuhuaAdminMenuMode ? sessionStorage.getItem('token') : localStorage.getItem('Token');
    if (token && token !== 'null') headers.set('Token', token);
    const response = await fetch(new URL(path, root), {...options, headers});
    const result = await response.json().catch(() => null);
    if (!response.ok || result?.code !== 0) {
      const fallback = response.ok ? XHLocale.t('请求失败','Ошибка запроса') : 'HTTP ' + response.status;
      const error = new Error(result?.msg || fallback);
      error.code = result?.code || response.status;
      error.status = response.status;
      error.requestId = result?.requestId || response.headers.get('X-Request-Id');
      throw error;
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

  // Only the three dishes identified on the restaurant's own banner have editorial photos.
  const specials = new Map([['大盘鸡','intro-left'], ['锅包肉','intro-right'], ['风味茄子','feature']]);
  function specialPhoto(name) {
    const key = specials.get(name);
    return key ? new URL('front/assets/site-images/'+key+'.jpg?v=14.3.7', root).href : '';
  }
  let photoIndex;
  function readPhotoIndex() {
    if (!photoIndex) {
      photoIndex = fetch(new URL('front/dish-images.jsp', root), {cache: 'no-store'})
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
      if (file) return new URL('front/assets/dishes/' + file, root).href;
    }
    return window.XiuhuaAdminMenuMode ? null : specialPhoto(item.xiaochimingcheng);
  }

  async function loadMenu() {
    readPhotoIndex();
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
  window.XiuhuaShowcase = {root, api, menu:loadMenu, image, imageKeys, items, specialPhoto};
})();
