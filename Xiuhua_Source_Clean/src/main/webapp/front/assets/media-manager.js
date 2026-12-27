(function () {
  'use strict';
  // media-manager.html is /jsp/, so ../ points to the application root.
  var appRoot = new URL('../', window.location.href);
  var notice = document.getElementById('notice');
  var slotGrid = document.getElementById('slotGrid');
  var dishGrid = document.getElementById('dishGrid');
  var allDishes = [];
  var MAX_BYTES = 8 * 1024 * 1024;

  function token() {
    var adminSessionToken = sessionStorage.getItem('token');
    if (sessionStorage.getItem('role') === '管理员' && adminSessionToken) return adminSessionToken;
    return localStorage.getItem('Token') || adminSessionToken || '';
  }
  function path(p) { return new URL(p, appRoot).href; }
  function message(text, type) {
    notice.textContent = text;
    notice.className = 'notice' + (type ? ' ' + type : '');
  }
  function node(tag, cls, text) {
    var item = document.createElement(tag);
    if (cls) item.className = cls;
    if (text !== undefined) item.textContent = text;
    return item;
  }
  async function api(route, options) {
    var opts = options || {};
    opts.headers = Object.assign({'Token':token()}, opts.headers || {});
    opts.credentials = 'same-origin';
    var res = await fetch(path(route), opts);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    var json = await res.json();
    if (json.code !== 0) throw new Error(json.msg || '操作失败 / Ошибка');
    return json;
  }
  function uploadForm(fields, file) {
    var form = new FormData();
    Object.keys(fields).forEach(function(key) { form.append(key, fields[key]); });
    form.append('file', file);
    return form;
  }
  function validate(file) {
    if (!file) throw new Error('请先选择图片 / Выберите изображение');
    if (file.size > MAX_BYTES) throw new Error('文件不能超过 8MB / Не более 8 МБ');
    if (!/\.(jpe?g|png)$/i.test(file.name)) throw new Error('仅支持 JPG、PNG / Только JPG и PNG');
  }
  function photoUrl(url, version) {
    if (!url) return '';
    var result = new URL(url, window.location.href);
    if (result.origin !== window.location.origin) return '';
    result.searchParams.set('v', String(version || Date.now()));
    return result.href;
  }
  function createCard(item, kind) {
    var card = node('article', kind === 'site' ? 'slot-card' : 'dish-card');
    if (kind === 'site') card.dataset.slot = item.key;
    var image = node('img', kind === 'site' ? 'slot-image' : 'dish-image');
    image.alt = item.title || item.name || '图片 / Фото';
    image.loading = 'lazy';
    image.src = photoUrl(item.imageUrl, item.updatedAt);
    image.onerror = function() {
      this.onerror = null;
      if (kind === 'site') this.src = photoUrl(item.defaultUrl, 1);
      else this.style.visibility = 'hidden';
    };
    card.appendChild(image);
    var body = node('div', 'slot-body');
    var head = node('div', 'card-head');
    var title = node('h3', '', kind === 'site' ? item.title : (item.name || '未命名菜品 / Блюдо'));
    if (kind === 'site') title.appendChild(node('small', '', item.titleRu));
    head.appendChild(title);
    head.appendChild(node('span', 'tag' + (item.custom ? ' custom' : ''), item.custom ? '已自定义 / Изменено' : '默认 / Исходное'));
    body.appendChild(head);
    if (kind === 'site') body.appendChild(node('p', 'card-note', item.note));
    var actions = node('div', 'card-actions');
    var label = node('label', 'file-label', '选择图片 / Выбрать');
    var fileInput = node('input');
    fileInput.type = 'file';
    fileInput.accept = 'image/jpeg,image/png,.jpg,.jpeg,.png';
    fileInput.setAttribute('aria-label', '选择' + (item.title || item.name) + '图片');
    label.appendChild(fileInput);
    actions.appendChild(label);
    var upload = node('button', 'button-primary', '保存更换 / Сохранить');
    upload.type = 'button';
    upload.disabled = true;
    actions.appendChild(upload);
    var reset = node('button', 'button-quiet', '恢复原图 / Вернуть');
    reset.type = 'button';
    reset.disabled = kind === 'site' ? !item.custom : !item.canReset;
    actions.appendChild(reset);
    body.appendChild(actions);
    var selected = node('div', 'file-selected', '尚未选择新照片 / Фото не выбрано');
    body.appendChild(selected);
    card.appendChild(body);
    var previewObjectUrl = null;
    fileInput.addEventListener('change', function() {
      var file = fileInput.files && fileInput.files[0];
      if (previewObjectUrl) URL.revokeObjectURL(previewObjectUrl);
      previewObjectUrl = null;
      upload.disabled = !file;
      selected.textContent = file ? file.name + ' · ' + (file.size / 1024 / 1024).toFixed(2) + ' MB' : '尚未选择新照片 / Фото не выбрано';
      if (file) {
        previewObjectUrl = URL.createObjectURL(file);
        image.style.visibility = 'visible';
        image.src = previewObjectUrl;
      } else image.src = photoUrl(item.imageUrl, item.updatedAt);
    });
    upload.addEventListener('click', async function() {
      var file = fileInput.files && fileInput.files[0];
      try { validate(file); } catch (err) { message(err.message, 'error'); return; }
      upload.disabled = true;
      reset.disabled = true;
      message('正在上传并保存图片… / Загрузка и сохранение…');
      try {
        await api(kind === 'site' ? 'site-media/admin/upload' : 'site-media/admin/dish-upload', {
          method:'POST', body:uploadForm(kind === 'site' ? {slot:item.key} : {id:item.id}, file)
        });
        if (kind === 'dish') XiuhuaImages.notifyDish(appRoot, item.id);
        message('图片已保存，刷新官网即可看到新照片。 / Фото обновлено. Обновите сайт.', 'success');
        await refresh(kind);
      } catch (err) {
        message('上传失败：' + err.message, 'error');
        upload.disabled = false;
        reset.disabled = kind === 'site' ? !item.custom : !item.canReset;
      } finally { if (previewObjectUrl) URL.revokeObjectURL(previewObjectUrl); }
    });
    reset.addEventListener('click', async function() {
      if (!confirm('确定恢复原来的照片吗？ / Восстановить исходное фото?')) return;
      reset.disabled = true;
      message('正在恢复图片… / Восстанавливаем фото…');
      var form = new URLSearchParams(kind === 'site' ? {slot:item.key} : {id:String(item.id)});
      try {
        await api(kind === 'site' ? 'site-media/admin/reset' : 'site-media/admin/dish-reset', {
          method:'POST', headers:{'Content-Type':'application/x-www-form-urlencoded;charset=UTF-8'}, body:form
        });
        if (kind === 'dish') XiuhuaImages.notifyDish(appRoot, item.id);
        message('已恢复原图。 / Исходное фото восстановлено.', 'success');
        await refresh(kind);
      } catch (err) { message('恢复失败：' + err.message, 'error'); reset.disabled = false; }
    });
    return card;
  }
  async function loadSlots() {
    var result = await api('site-media/manifest');
    slotGrid.replaceChildren();
    result.data.slots.forEach(function(slot) { slotGrid.appendChild(createCard(slot, 'site')); });
  }
  function renderDishes() {
    var query = document.getElementById('dishSearch').value.trim().toLowerCase();
    var filtered = allDishes.filter(function(d) { return (d.name || '').toLowerCase().indexOf(query) !== -1 || String(d.id).indexOf(query) !== -1; });
    dishGrid.replaceChildren();
    document.getElementById('dishCount').textContent = filtered.length + ' 道菜 / блюд';
    if (!filtered.length) dishGrid.appendChild(node('p', 'loading', '没有匹配的菜品 / Блюда не найдены'));
    filtered.forEach(function(dish) { dishGrid.appendChild(createCard(dish, 'dish')); });
  }
  async function loadDishes() {
    var result = await api('site-media/admin/dishes');
    allDishes = result.data || [];
    renderDishes();
  }
  async function refresh(kind) {
    if (kind === 'site') await loadSlots();
    else await loadDishes();
  }
  async function init() {
    try {
      await api('site-media/admin/status');
    } catch (err) {
      message('管理员身份验证失败，请先登录。 / Войдите как администратор. ' + err.message, 'error');
      document.getElementById('loginHelp').hidden = false;
      return;
    }
    document.getElementById('managerContent').hidden = false;
    message('管理员已登录，可以管理首页和菜品图片。 / Администратор вошёл в систему.', 'success');
    var results = await Promise.allSettled([loadSlots(), loadDishes()]);
    if (results.some(function(x) { return x.status === 'rejected'; })) {
      message('部分图片信息加载失败，请检查 Docker 和数据库。 / Ошибка загрузки. Проверьте Docker и базу данных.', 'error');
    }
    document.getElementById('dishSearch').addEventListener('input', renderDishes);
  }
  init();
}());
