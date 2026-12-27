(function () {
  'use strict';
  const token = sessionStorage.getItem('token');
  if (!window.XiuhuaAdminMenuMode) return;
  const root = new URL(document.body.dataset.context, location.origin);

  async function api(path, options = {}) {
    const headers = new Headers(options.headers);
    headers.set('Token', token);
    const response = await fetch(new URL(path, root), {...options, headers, cache: 'no-store'});
    const result = await response.json();
    if (!response.ok || result.code !== 0) {
      throw new Error(result.msg || XHLocale.t('操作失败','Ошибка'));
    }
    return result;
  }

  const json = data => ({
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify(data)
  });

  async function compressPhoto(file) {
    if (file.size > 8 * 1024 * 1024) throw new Error(XHLocale.t('请选择不超过 8 MB 的图片','Максимум 8 МБ'));
    const bitmap = await createImageBitmap(file);
    try {
      if (Math.min(bitmap.width, bitmap.height) < 100 || Math.max(bitmap.width, bitmap.height) > 8000) {
        throw new Error(XHLocale.t('图片尺寸须为 100–8000 像素','Размер 100–8000 пикселей'));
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
      if (!blob) throw new Error(XHLocale.t('图片压缩失败','Не удалось обработать фото'));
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
  let createdDishId = null;
  const addButton = document.getElementById('menuAdminAdd');
  function showEditor(dish) {
    activeDish = dish;
    createdDishId = null;
    form.reset();
    status.textContent = '';
    document.getElementById('menuAdminTitle').textContent = dish
      ? XHLocale.t('编辑菜品','Редактирование блюда') : XHLocale.t('添加菜品','Добавить блюдо');
    document.getElementById('menuAdminCategoryField').hidden = false;
    document.getElementById('menuAdminUploadAction').hidden = !dish;
    document.getElementById('menuAdminPhotoLabel').textContent = dish
      ? XHLocale.t('替换图片','Заменить фото') : XHLocale.t('菜品图片（可选）','Фото блюда (необязательно)');
    fields.category.required = true;
    fields.category.value = dish ? String(dish.categoryId) : '';
    fields.saveDish.textContent = dish ? XHLocale.t('保存资料','Сохранить') : XHLocale.t('添加菜品','Добавить блюдо');
    for (const field of ['xiaochimingcheng', 'russianname', 'jianjie', 'portiontext', 'price']) {
      fields[field].value = dish?.[field] ?? '';
    }
    busy(false);
    dialog.showModal();
  }
  addButton.addEventListener('click', () => openEditor(null));
  async function openEditor(dish) {
    if (addButton.disabled || dialog.open || pending) return;
    addButton.disabled = true;
    const notice = document.getElementById('menuAdminNotice');
    try {
      const categories = new Map();
      const limit = 100;
      for (let page = 1; ; page++) {
        const {data} = await api('menu-categories/list?page=' + page + '&limit=' + limit);
        for (const row of data.list) if (row.xiaochileixing) categories.set(String(row.id), XHLocale.t(row.xiaochileixing,row.russianname || row.xiaochileixing));
        if (data.list.length < limit || page >= data.totalPage) break;
      }
      if (!categories.size) throw new Error(XHLocale.t('请先在后台创建菜品分类','Сначала создайте категорию'));
      fields.category.replaceChildren(new Option(XHLocale.t('请选择分类','Выберите категорию'), ''),
        ...Array.from(categories, ([id,label]) => new Option(label, id)));
      notice.hidden = true;
      showEditor(dish);
    } catch (error) {
      notice.textContent = XHLocale.message(error.message) || XHLocale.t('分类加载失败','Не удалось загрузить категории');
      notice.hidden = false;
    } finally {
      addButton.disabled = false;
    }
  }
  let pending = false;
  function busy(value) {
    pending = value;
    for (const control of fields) control.disabled = value || (createdDishId !== null && !['photo', 'saveDish', 'closeEditor'].includes(control.name));
  }
  dialog.addEventListener('cancel', event => { if (pending) event.preventDefault(); });
  dialog.addEventListener('close', () => { if (createdDishId) location.reload(); });
  fields.closeEditor.addEventListener('click', () => dialog.close());

  async function perform(action, message) {
    busy(true);
    status.textContent = XHLocale.t('正在保存…','Сохранение…');
    try {
      await action();
      location.reload();
    } catch (error) {
      status.textContent = XHLocale.message(error.message) || message;
      busy(false);
    }
  }

  async function uploadDishPhoto(id, photo) {
    const data = new FormData();
    data.set('id', String(id));
    data.set('file', photo, 'dish.jpg');
    await api('site-media/admin/dish-upload', {method: 'POST', body: data});
    XiuhuaImages.notifyDish(root, id);
  }

  form.addEventListener('submit', event => {
    event.preventDefault();
    if (pending) return;
    if (createdDishId) {
      const file = fields.photo.files[0];
      if (!file) {
        status.textContent = XHLocale.t('菜品已保存。请选择图片重试，或关闭表单。','Блюдо сохранено. Выберите фото или закройте окно.');
        return;
      }
      perform(async () => uploadDishPhoto(createdDishId, await compressPhoto(file)), XHLocale.t('上传失败','Ошибка загрузки'));
      return;
    }
    const name = fields.xiaochimingcheng.value.trim();
    if (!name) {
      status.textContent = XHLocale.t('请输入菜名','Укажите название');
      return;
    }
    const editing = activeDish !== null;
    if (!confirm(editing ? XHLocale.t('保存菜品信息？','Сохранить изменения?') : XHLocale.t('添加这道菜？','Добавить блюдо?'))) return;
    const dish = {
      xiaochimingcheng: name,
      categoryId: fields.category.value,
      russianname: fields.russianname.value.trim(),
      jianjie: fields.jianjie.value.trim(),
      portiontext: fields.portiontext.value.trim(),
      price: fields.price.valueAsNumber
    };
    if (editing) {
      dish.id = activeDish.id;
      perform(() => api('menu/update', json(dish)), XHLocale.t('保存失败','Ошибка сохранения'));
      return;
    }
    dish.xinxibianhao = 'MENU-' + Date.now() + '-' + Math.floor(Math.random() * 1000000);
    const file = fields.photo.files[0];
    perform(async () => {
      const photo = file ? await compressPhoto(file) : null;
      const result = await api('menu/save', json(dish));
      if (!photo) return;
      createdDishId = result.id;
      try {
        await uploadDishPhoto(createdDishId, photo);
      } catch (error) {
        fields.saveDish.textContent = XHLocale.t('重试上传','Повторить загрузку');
        throw new Error(XHLocale.t('菜品已保存，图片上传失败 ','Блюдо сохранено, фото не загружено. ') + error.message);
      }
    }, XHLocale.t('保存失败','Ошибка сохранения'));
  });

  fields.uploadPhoto.addEventListener('click', () => {
    const file = fields.photo.files[0];
    if (pending || !activeDish || !file) {
      if (!pending) status.textContent = XHLocale.t('请先选择图片','Выберите фото');
      return;
    }
    if (!confirm(XHLocale.t('上传新图片？未保存的菜品资料将丢失。','Загрузить фото? Несохранённые изменения пропадут.'))) return;
    perform(async () => {
      await uploadDishPhoto(activeDish.id, await compressPhoto(file));
    }, XHLocale.t('上传失败','Ошибка загрузки'));
  });

  window.XiuhuaMenuAdmin = async function (items, cards) {
    const notice = document.getElementById('menuAdminNotice');
    function loginRequired() {
      notice.hidden = false;
      notice.textContent = XHLocale.t('请重新登录管理员账号。 ','Войдите как администратор. ');
      const login = document.createElement('a');
      login.href = new URL('jsp/login.jsp', root);
      login.textContent = XHLocale.t('管理员登录','Вход');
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
      edit.textContent = XHLocale.t('编辑','Изменить');
      edit.addEventListener('click', () => openEditor(dish));
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.textContent = '×';
      remove.setAttribute('aria-label', XHLocale.t('删除菜品','Удалить блюдо'));
      remove.addEventListener('click', async () => {
        const name = XHLocale.t(dish.xiaochimingcheng,dish.russianname || dish.xiaochimingcheng);
        if (!confirm(XHLocale.t('永久删除菜品\n','Удалить блюдо?\n') + name)) return;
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
