(function () {
  'use strict';
  const token = sessionStorage.getItem('token');
  if (!window.XiuhuaAdminMenuMode) return;
  const root = new URL('../', location.href);

  async function api(path, options = {}) {
    const headers = new Headers(options.headers);
    headers.set('Token', token);
    const response = await fetch(new URL(path, root), {...options, headers, cache: 'no-store'});
    const result = await response.json();
    if (!response.ok || result.code !== 0) {
      throw new Error(result.msg || '操作失败 / Ошибка');
    }
    return result;
  }

  const json = data => ({
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify(data)
  });

  async function compressPhoto(file) {
    if (file.size > 8 * 1024 * 1024) throw new Error('请选择不超过 8 MB 的图片 / Максимум 8 МБ');
    const bitmap = await createImageBitmap(file);
    try {
      if (Math.min(bitmap.width, bitmap.height) < 100 || Math.max(bitmap.width, bitmap.height) > 8000) {
        throw new Error('图片尺寸须为 100–8000 像素 / Размер 100–8000 пикселей');
      }
      const scale = Math.min(1, 1280 / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(100, Math.round(bitmap.width * scale));
      canvas.height = Math.max(100, Math.round(bitmap.height * scale));
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      const width = Math.round(bitmap.width * scale);
      const height = Math.round(bitmap.height * scale);
      ctx.drawImage(bitmap, (canvas.width - width) / 2, (canvas.height - height) / 2, width, height);
      const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.84));
      if (!blob) throw new Error('图片压缩失败 / Не удалось обработать фото');
      return blob;
    } finally {
      bitmap.close();
    }
  }

  const dialog = document.getElementById('menuAdminDialog');
  const form = dialog.querySelector('form');
  const status = dialog.querySelector('[role=status]');
  const fields = form.elements;
  let activeDish = null;
  const addButton = document.getElementById('menuAdminAdd');
  function openEditor(dish) {
    activeDish = dish;
    form.reset();
    status.textContent = '';
    document.getElementById('menuAdminTitle').textContent = dish
      ? '编辑菜品 / Редактирование блюда' : '添加菜品 / Добавить блюдо';
    document.getElementById('menuAdminPhotoFields').hidden = !dish;
    for (const field of ['xiaochimingcheng', 'russianname', 'jianjie', 'portiontext', 'price']) {
      fields[field].value = dish?.[field] ?? '';
    }
    dialog.showModal();
  }
  addButton.addEventListener('click', () => openEditor(null));
  let pending = false;
  function busy(value) {
    pending = value;
    for (const control of fields) control.disabled = value;
  }
  dialog.addEventListener('cancel', event => { if (pending) event.preventDefault(); });
  fields.closeEditor.addEventListener('click', () => dialog.close());

  async function perform(action, message) {
    busy(true);
    status.textContent = '正在保存… / Сохранение…';
    try {
      await action();
      location.reload();
    } catch (error) {
      status.textContent = error.message || message;
      busy(false);
    }
  }

  form.addEventListener('submit', event => {
    event.preventDefault();
    if (pending) return;
    const name = fields.xiaochimingcheng.value.trim();
    if (!name) {
      status.textContent = '请输入菜名 / Укажите название';
      return;
    }
    const editing = activeDish !== null;
    if (!confirm(editing ? '保存菜品信息？ / Сохранить изменения?' : '添加这道菜？ / Добавить блюдо?')) return;
    const dish = {
      xiaochimingcheng: name,
      russianname: fields.russianname.value.trim(),
      jianjie: fields.jianjie.value.trim(),
      portiontext: fields.portiontext.value.trim(),
      price: fields.price.valueAsNumber
    };
    if (editing) dish.id = activeDish.id;
    else dish.xinxibianhao = 'MENU-' + Date.now() + '-' + Math.floor(Math.random() * 1000000);
    perform(() => api(editing ? 'menu/update' : 'menu/save', json(dish)), '保存失败 / Ошибка сохранения');
  });

  fields.uploadPhoto.addEventListener('click', () => {
    const file = fields.photo.files[0];
    if (pending || !activeDish || !file) {
      if (!pending) status.textContent = '请先选择图片 / Выберите фото';
      return;
    }
    if (!confirm('上传新图片？未保存的菜品资料将丢失。 / Загрузить фото? Несохранённые изменения пропадут.')) return;
    perform(async () => {
      const data = new FormData();
      data.set('id', String(activeDish.id));
      data.set('file', await compressPhoto(file), 'dish.jpg');
      await api('site-media/admin/dish-upload', {method: 'POST', body: data});
    }, '上传失败 / Ошибка загрузки');
  });

  window.XiuhuaMenuAdmin = async function (items, cards) {
    const notice = document.getElementById('menuAdminNotice');
    function loginRequired() {
      notice.hidden = false;
      notice.textContent = '请重新登录管理员账号。 / Войдите как администратор. ';
      const login = document.createElement('a');
      login.href = new URL('jsp/login.jsp', root);
      login.textContent = '管理员登录 / Вход';
      notice.append(login);
    }
    if (!token || sessionStorage.getItem('accountTableName') !== 'users') {
      loginRequired();
      return;
    }
    try {
      const result = await api('site-media/admin/status');
      if (result.admin !== true) {
        loginRequired();
        return;
      }
    } catch (error) {
      loginRequired();
      return;
    }
    addButton.hidden = false;
    cards.forEach((card, index) => {
      const dish = items[index];
      const controls = document.createElement('div');
      controls.className = 'menu-admin-controls';
      const edit = document.createElement('button');
      edit.type = 'button';
      edit.textContent = '编辑 / Изменить';
      edit.addEventListener('click', () => openEditor(dish));
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.textContent = '×';
      remove.setAttribute('aria-label', '删除菜品 / Удалить блюдо');
      remove.addEventListener('click', async () => {
        const name = dish.xiaochimingcheng || dish.russianname;
        if (!confirm('永久删除菜品 / Удалить блюдо?\n' + name)) return;
        remove.disabled = true;
        try {
          await api('menu/delete', json([dish.id]));
          location.reload();
        } catch (error) {
          alert(error.message);
          remove.disabled = false;
        }
      });
      controls.append(edit, remove);
      card.append(controls);
    });
  };
})();
