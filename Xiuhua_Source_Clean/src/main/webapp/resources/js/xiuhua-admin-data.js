(() => {
  'use strict';
  const panel = document.getElementById('adminDataWorkspace');
  const root = new URL(document.body.dataset.context, location.origin);
  const field = (key, zh, ru, type = 'text') => ({key, label: [zh, ru], type});
  const name = field('mendianmingcheng', '门店名称', 'Ресторан');
  const address = field('mendiandizhi', '门店地址', 'Адрес');
  const person = field('xingming', '姓名', 'Имя');
  const account = field('gerenzhanghao', '个人账号', 'Аккаунт');
  const modules = {
    xiaochileixing: {
      fields: [field('russianname','俄文名称','Название по-русски'), field('xiaochileixing','中文名称','Название по-китайски')],
      search: ['xiaochileixing']
    },
    yonghu: {
      fields: [account, person, field('shoujihaoma','手机号码','Телефон'), field('xingbie','性别','Пол'),
        field('nianling','年龄','Возраст','number'), field('shenfenzhenghaoma','身份证号码','Документ'),
        field('xiangpian','照片','Фото','file'), field('money','余额','Баланс','number')],
      search: ['gerenzhanghao','xingming']
    },
    mendianxinxi: {
      fields: [field('mendianbianhao','门店编号','Номер'), name, address, field('lianxiren','联系人','Контакт'),
        field('lianxidianhua','联系电话','Телефон'), field('mendiantupian','门店图片','Фото','file'),
        field('faburiqi','发布日期','Дата публикации','date')],
      search: ['mendianmingcheng','mendiandizhi']
    },
    yuyuexinxi: {
      fields: [field('yuyuebianhao','预约编号','Номер брони'), name, address,
        field('yuyuezhuangtai','预约状态','Статус'), account, person,
        field('shenqingriqi','申请日期','Дата','date'), field('sfsh','审核','Подтверждение'),
        field('shhf','审核回复','Ответ')],
      search: ['mendianmingcheng','xingming'], reviewOnly: true
    },
    chat: {
      fields: [field('userid','顾客编号','Номер гостя','number'), field('ask','顾客消息','Сообщение гостя','textarea'),
        field('reply','客服回复','Ответ поддержки','textarea'), field('isreply','状态','Статус','number')],
      search: []
    },
    config: {
      fields: [field('name','名称','Название'), field('value','轮播图','Изображение','file')],
      search: ['name']
    }
  };
  const t = (zh, ru) => document.documentElement.lang === 'ru' ? ru : zh;
  const node = (tag, text, cls) => {
    const element = document.createElement(tag);
    if (text != null) element.textContent = text;
    if (cls) element.className = cls;
    return element;
  };
  const button = (text, action, cls = 'xho-outline') => {
    const element = node('button', text, 'xho-btn ' + cls);
    element.type = 'button';
    element.addEventListener('click', action);
    return element;
  };
  let state;
  async function api(path, body) {
    const options = {headers: {Token: sessionStorage.getItem('token') || ''}, cache: 'no-store'};
    if (body !== undefined) {
      options.method = 'POST';
      if (body instanceof FormData) options.body = body;
      else {
        options.headers['Content-Type'] = 'application/json';
        options.body = JSON.stringify(body);
      }
    }
    const response = await fetch(new URL(path, root), options);
    if (!response.ok) throw new Error(t('请求失败','Ошибка запроса') + ' (' + response.status + ')');
    const result = await response.json();
    if (result.code !== 0) throw new Error(result.msg || t('请求失败','Ошибка запроса'));
    return result;
  }
  function message(text) {
    const status = panel.querySelector('[role=status]');
    if (status) status.textContent = text;
  }
  function image(value) {
    const photo = node('img');
    photo.alt = '';
    photo.width = 42;
    photo.height = 42;
    photo.style.objectFit = 'cover';
    photo.style.borderRadius = '6px';
    photo.addEventListener('error', () => photo.replaceWith(node('span', '—')));
    try {
      const url = new URL(String(value).split(',')[0], root);
      if (url.protocol === 'http:' || url.protocol === 'https:') photo.src = url.href;
    } catch { return node('span', '—'); }
    return photo;
  }
  async function refresh() {
    const current = state;
    const generation = ++current.generation;
    current.loading = true;
    current.error = '';
    if (!current.hasResult) render();
    panel.querySelector('.admin-data-loading').textContent = '';
    const timer = setTimeout(() => {
      if (state === current && generation === current.generation) {
        panel.querySelector('.admin-data-loading').textContent = t('正在加载…','Загрузка…');
      }
    }, 250);
    try {
      const query = new URLSearchParams({page: current.page, limit: 10, sort: current.sort, order: current.order});
      for (const [key, value] of Object.entries(current.filters)) if (value) query.set(key, '%' + value + '%');
      const {data} = await api(current.key + '/page?' + query);
      if (state !== current || generation !== current.generation) return;
      current.rows = data.list || [];
      current.hasResult = true;
      current.pages = Math.max(1, Math.ceil(Number(data.total || 0) / 10));
      if (current.page > current.pages) {
        current.page = current.pages;
        return refresh();
      }
    } catch (error) {
      if (state !== current || generation !== current.generation) return;
      current.error = error.message;
    } finally {
      clearTimeout(timer);
    }
    if (state !== current || generation !== current.generation) return;
    current.loading = false;
    current.selected.clear();
    render();
  }
  async function removeRows(ids) {
    const current = state;
    if (current.busy || !ids.length || !confirm(t('确定删除选中的记录？','Удалить выбранные записи?'))) return;
    current.busy = true;
    render();
    try {
      await api(current.key + '/delete', ids);
      if (state === current) await refresh();
    } catch (error) {
      if (state === current) current.error = error.message;
    } finally {
      current.busy = false;
      if (state === current) render();
    }
  }
  function showForm(row, readOnly, replyOnly = false) {
    const current = state;
    const schema = modules[current.key];
    const dialog = node('dialog', null, 'admin-data-dialog');
    const title = node('h2', readOnly ? t('查看','Просмотр') : row ? t('编辑','Редактирование') : t('新增','Добавление'));
    const form = node('form', null, 'admin-data-fields');
    const error = node('p');
    error.setAttribute('role','alert');
    let fields = schema.reviewOnly && !readOnly ? schema.fields.filter(f => ['sfsh','shhf'].includes(f.key)) : [...schema.fields];
    const sendReply = current.key === 'chat' && !readOnly && (!row || replyOnly);
    if (sendReply) fields = schema.fields.filter(f => ['userid','reply'].includes(f.key));
    if (current.key === 'yonghu' && !row) fields.push(field('mima','初始密码','Начальный пароль','password'));
    for (const f of fields) {
      const label = node('label', t(...f.label));
      if (readOnly) {
        label.append(f.type === 'file' && row[f.key] ? image(row[f.key]) : node('strong', row[f.key] ?? '—'));
      } else {
        const input = node(f.key === 'sfsh' ? 'select' : f.type === 'textarea' ? 'textarea' : 'input');
        input.name = f.key;
        if (f.key === 'sfsh') {
          for (const [value, ru] of [['是','Да'],['否','Нет']]) {
            const option = node('option', t(value, ru));
            option.value = value;
            input.append(option);
          }
          input.value = row?.sfsh === '否' ? '否' : '是';
        } else {
          if (f.type !== 'textarea') input.type = f.type;
          if (f.type !== 'file') input.value = sendReply && f.key === 'reply' ? '' : row?.[f.key] ?? '';
          else input.accept = 'image/*';
          if (sendReply) {
            input.required = true;
            if (f.key === 'userid') { input.min = '1'; input.readOnly = replyOnly; }
          }
          if (f.type === 'number') input.step = f.key === 'money' ? '0.01' : '1';
          if (f.type === 'password') { input.required = true; input.minLength = 8; input.maxLength = 72; }
          if (['xiaochileixing','gerenzhanghao','mendianmingcheng','name'].includes(f.key)) input.required = true;
        }
        label.append(input);
      }
      form.append(label);
    }
    const actions = node('div', null, 'admin-data-actions');
    const close = button(t('关闭','Закрыть'), () => dialog.close());
    actions.append(close);
    if (!readOnly) {
      const submit = node('button', t('保存','Сохранить'), 'xho-btn xho-outline');
      submit.type = 'submit';
      actions.append(submit);
      form.addEventListener('submit', async event => {
        event.preventDefault();
        submit.disabled = true;
        const body = sendReply ? {isreply: 0} : row ? {id: row.id} : {};
        try {
          for (const f of fields) {
            const input = form.elements.namedItem(f.key);
            if (f.type === 'file') {
              if (!input.files.length) continue;
              const upload = new FormData();
              upload.append('file', input.files[0]);
              const result = await api('file/upload', upload);
              body[f.key] = 'upload/' + result.file;
            } else if (f.type === 'number') {
              if (input.value !== '') body[f.key] = Number(input.value);
            } else body[f.key] = input.value;
          }
          await api(current.key + (row && !sendReply ? '/update' : '/save'), body);
          dialog.close();
          if (state === current) await refresh();
        } catch (failure) { error.textContent = failure.message; }
        finally { submit.disabled = false; }
      });
    }
    form.append(error, actions);
    dialog.append(title, form);
    dialog.addEventListener('close', () => dialog.remove(), {once:true});
    panel.append(dialog);
    dialog.showModal();
  }
  function render() {
    const current = state;
    const schema = modules[current.key];
    const toolbar = node('form', null, 'admin-data-actions');
    for (const key of schema.search) {
      const f = schema.fields.find(item => item.key === key);
      const input = node('input');
      input.type = 'search';
      input.name = key;
      input.placeholder = t(...f.label);
      input.setAttribute('aria-label', input.placeholder);
      input.value = current.filters[key] || '';
      toolbar.append(input);
    }
    const search = node('button', t('查询','Поиск'), 'xho-btn xho-outline');
    toolbar.append(search);
    toolbar.addEventListener('submit', event => {
      event.preventDefault();
      current.filters = Object.fromEntries([...new FormData(toolbar)].map(([k,v]) => [k,v.trim()]));
      current.page = 1;
      refresh();
    });
    let bulk;
    if (!schema.reviewOnly) {
      toolbar.append(button(t('添加','Добавить'), () => showForm(null, false)));
      bulk = button(t('删除选中','Удалить выбранные'), () => removeRows([...current.selected]));
      bulk.disabled = !current.selected.size || current.busy;
      toolbar.append(bulk);
    }
    const status = node('p', current.error);
    status.hidden = !current.error;
    const loading = node('span', null, 'admin-data-loading');
    loading.setAttribute('role','status');
    status.setAttribute('role','status');
    const wrap = node('div', null, 'table-wrap');
    const table = node('table');
    const head = table.createTHead().insertRow();
    const cell = (tag, text) => node(tag, text);
    const check = () => { const input = node('input'); input.type = 'checkbox'; return input; };
    let all;
    if (bulk) {
      all = check();
      all.setAttribute('aria-label', t('选中本页','Выбрать страницу'));
      const th = cell('th');
      th.append(all);
      head.append(th);
    }
    for (const f of schema.fields) {
      const th = cell('th');
      th.scope = 'col';
      const sort = button(t(...f.label), () => {
        current.order = current.sort === f.key && current.order === 'asc' ? 'desc' : 'asc';
        current.sort = f.key;
        current.page = 1;
        refresh();
      }, 'admin-data-sort');
      if (current.sort === f.key) th.setAttribute('aria-sort', current.order === 'asc' ? 'ascending' : 'descending');
      th.append(sort);
      head.append(th);
    }
    head.append(cell('th', t('操作','Действия')));
    const body = table.createTBody();
    const boxes = [];
    for (const item of current.rows) {
      const tr = body.insertRow();
      if (bulk) {
        const box = check();
        box.setAttribute('aria-label', t('选择记录','Выбрать запись') + ' ' + item.id);
        box.checked = current.selected.has(item.id);
        boxes.push([box, item.id]);
        box.addEventListener('change', () => {
          if (box.checked) current.selected.add(item.id); else current.selected.delete(item.id);
          bulk.disabled = !current.selected.size || current.busy;
          all.checked = current.selected.size === current.rows.length;
          all.indeterminate = current.selected.size > 0 && !all.checked;
        });
        tr.insertCell().append(box);
      }
      for (const f of schema.fields) {
        const td = tr.insertCell();
        if (f.type === 'file' && item[f.key]) td.append(image(item[f.key]));
        else if (current.key === 'chat' && f.key === 'isreply') {
          td.textContent = Number(item.isreply) === 1 ? t('未回复','Без ответа') : t('已回复','Отвечено');
        } else td.textContent = item[f.key] ?? '—';
      }
      const actions = node('div', null, 'admin-data-actions');
      actions.append(button(t('查看','Просмотр'), () => showForm(item, true)),
        button(schema.reviewOnly ? t('审核','Проверить') : t('编辑','Изменить'), () => showForm(item, false)));
      if (current.key === 'chat' && item.userid) actions.append(button(t('回复','Ответить'), () => showForm(item, false, true)));
      if (bulk) actions.append(button(t('删除','Удалить'), () => removeRows([item.id])));
      tr.insertCell().append(actions);
    }
    if (all) {
      all.checked = boxes.length > 0 && current.selected.size === boxes.length;
      all.indeterminate = current.selected.size > 0 && !all.checked;
      all.disabled = !boxes.length;
      all.addEventListener('change', () => {
        current.selected.clear();
        for (const [box, id] of boxes) {
          box.checked = all.checked;
          if (all.checked) current.selected.add(id);
        }
        bulk.disabled = !current.selected.size || current.busy;
      });
    }
    if (!current.loading && !current.rows.length && !current.error) {
      const td = body.insertRow().insertCell();
      td.colSpan = schema.fields.length + (bulk ? 2 : 1);
      td.textContent = t('暂无记录','Нет записей');
    }
    const pager = node('div', null, 'admin-data-actions');
    const prev = button(t('上一页','Назад'), () => { if (!current.loading) { current.page--; refresh(); } });
    const next = button(t('下一页','Далее'), () => { if (!current.loading) { current.page++; refresh(); } });
    prev.disabled = current.page <= 1 || current.loading;
    next.disabled = current.page >= current.pages || current.loading;
    pager.append(prev, node('span', current.page + ' / ' + current.pages), next);
    wrap.append(table);
    const tableRegion = node('div', null, 'admin-data-table-region');
    tableRegion.append(wrap, loading);
    panel.replaceChildren(toolbar, tableRegion, pager, status);
  }
  window.addEventListener('xiuhua:admin-locale', () => { if (state) render(); });
  window.XiuhuaAdminData = {
    supports: key => Object.hasOwn(modules, key),
    open(key) {
      state = {key, page:1, pages:1, filters:{}, rows:[], sort:'id', order:'asc', generation:0, selected:new Set()};
      panel.hidden = false;
      refresh();
    },
    close() {
      state = null;
      panel.hidden = true;
      panel.replaceChildren();
    }
  };
})();
