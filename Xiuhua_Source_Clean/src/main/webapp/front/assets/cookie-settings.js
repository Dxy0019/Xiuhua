// Browser preferences only. Account agreements and marketing are handled separately.
(() => {
  'use strict';
  const key = 'xh-cookie-choice';
  const version = '2026-12-27.1';
  const legal = new URL('../legal/index.html', document.currentScript.src);
  function read() {
    try {
      const row = JSON.parse(localStorage.getItem(key));
      return row?.version === version && Number.isSafeInteger(row.savedAt)
        && typeof row.preferences === 'boolean' && typeof row.analytics === 'boolean' ? row : null;
    } catch { return null; }
  }
  let choice = read();
  let dismissed = false;
  function allows(category) {
    return category === 'necessary' || (['preferences','analytics'].includes(category) && choice?.[category] === true);
  }
  window.XHCookies = Object.freeze({allows});
  function init() {
    const banner = document.createElement('div');
    banner.id = 'xh-cookie-banner';
    banner.setAttribute('role','region');
    banner.setAttribute('aria-labelledby','xh-cookie-title');
    const dialog = document.createElement('dialog');
    dialog.id = 'xh-cookie-dialog';
    dialog.setAttribute('aria-labelledby','xh-cookie-settings-title');
    document.body.append(banner, dialog);
    const zh = () => document.documentElement.lang.startsWith('zh');
    const t = (cn,ru) => zh() ? cn : ru;
    const url = section => legal.href + '?lang=' + (zh() ? 'zh' : 'ru') + (section ? '#' + section : '');
    function node(tag,parent,label) {
      const item = document.createElement(tag);
      if (label) item.textContent = label;
      parent.append(item);
      return item;
    }
    function link(parent,section,label) {
      const item = node('a',parent,label);
      item.href = url(section);
      item.target = '_blank';
      item.rel = 'noopener noreferrer';
      return item;
    }
    function button(parent,action,label) {
      const item = node('button',parent,label);
      item.type = 'button';
      item.dataset.cookieChoice = action;
      return item;
    }
    function render() {
      const title = t('Cookie 设置','Настройки cookie');
      for (const host of document.querySelectorAll('[data-xh-policy-links]')) {
        host.replaceChildren();
        link(host,'',t('法律信息','Правовая информация'));
        link(host,'privacy',t('隐私政策','Политика конфиденциальности'));
        const settings = node('button',host,title);
        settings.type = 'button';
        settings.className = 'xh-cookie-link';
        settings.dataset.cookieSettings = '';
      }
      for (const item of document.querySelectorAll('[data-xh-legal]')) {
        item.href = url(item.dataset.xhLegal);
        if(item.dataset.xhLegal === 'privacy')item.textContent = t('隐私政策','Политика конфиденциальности');
      }
      for (const item of document.querySelectorAll('.xh-cookie-link')) item.textContent = title;
      banner.replaceChildren();
      banner.hidden = !!choice || dismissed;
      button(banner,'dismiss','×').setAttribute('aria-label', t('关闭，本页仅使用必要存储','Закрыть и оставить только необходимые на этой странице'));
      const intro = node('div',banner);
      node('strong',intro,t('Cookie 与本机存储','Cookie и данные в браузере')).id = 'xh-cookie-title';
      node('p',intro,t('必要存储用于登录、购物车和收藏。您可以选择是否记住语言和允许统计。',
        'Для входа, корзины и избранного нужны данные в браузере. Вы решаете, запоминать ли язык и разрешать ли статистику.'));
      link(intro,'cookies',t('了解详情','Подробнее'));
      const actions = node('div',banner);
      actions.className = 'xh-cookie-actions';
      button(actions,'necessary',t('仅必要','Только необходимые'));
      button(actions,'all',t('全部接受','Принять все'));
      button(actions,'custom',t('自定义','Настроить')).setAttribute('aria-haspopup','dialog');
    }
    function option(id,label,description) {
      const row = node('label',dialog);
      const text = node('span',row);
      node('strong',text,label);
      node('small',text,description);
      const input = node('input',row);
      input.type = 'checkbox';
      input.name = id;
      input.checked = allows(id);
      input.disabled = id === 'necessary';
    }
    function open() {
      dialog.replaceChildren();
      node('h2',dialog,t('Cookie 设置','Настройки cookie')).id = 'xh-cookie-settings-title';
      link(dialog,'cookies',t('Cookie 使用政策','Политика использования cookie'));
      option('necessary',t('必要存储','Необходимые'),
        t('用于登录、购物车、收藏、当前标签页语言及保存您的选择。','Вход, корзина, избранное, язык текущей вкладки и сохранение этого выбора.'));
      option('preferences',t('记住语言','Запоминать язык'),
        t('允许在此设备上保留语言偏好。关闭后仅在当前标签页生效。','Сохранять язык на этом устройстве между посещениями. При отключении язык запомнится только в этой вкладке.'));
      option('analytics',t('访问统计','Статистика посещений'),
        t('当前未接入统计服务，不发送统计数据。','Сервис аналитики не подключён. Статистика не отправляется.'));
      const actions = node('div',dialog);
      actions.className = 'xh-cookie-actions';
      button(actions,'cancel',t('取消','Отмена'));
      button(actions,'save',t('保存选择','Сохранить выбор'));
      dialog.showModal();
    }
    function notify() {
      banner.hidden = !!choice;
      window.dispatchEvent(new Event('xh-cookie-change'));
    }
    function save(preferences,analytics) {
      choice = {version,preferences,analytics,savedAt:Date.now()};
      let blocked = false;
      try {
        localStorage.setItem(key,JSON.stringify(choice));
      } catch {
        // Never keep a stale opt-in if the browser blocks overwriting a setting.
        try { localStorage.removeItem(key); } catch {}
        choice = {...choice,preferences:false,analytics:false};
        blocked = true;
      }
      notify();
      if (dialog.open) dialog.close();
      if (blocked) {
        const warning = node('div',document.body,t('浏览器无法保存选择，本页只使用必要存储。',
          'Выбор не сохранён. На этой странице включены только необходимые настройки.'));
        warning.id = 'xh-cookie-warning';
        warning.setAttribute('role','status');
        setTimeout(() => warning.remove(),6500);
      }
    }
    document.addEventListener('click',event => {
      if (event.target.closest('[data-cookie-settings]')) {
        event.preventDefault();
        open();
        return;
      }
      const action = event.target.closest('[data-cookie-choice]')?.dataset.cookieChoice;
      if (action === 'dismiss') {
        dismissed = true;
        banner.hidden = true;
      }
      if (action === 'custom') open();
      if (action === 'cancel') dialog.close();
      if (action === 'necessary' || action === 'all') save(action === 'all',action === 'all');
      if (action === 'save') save(dialog.querySelector('[name=preferences]').checked,dialog.querySelector('[name=analytics]').checked);
    });
    function sync() {
      const next = read();
      if (JSON.stringify(next) === JSON.stringify(choice)) return;
      choice = next;
      if (dialog.open) dialog.close();
      notify();
    }
    window.addEventListener('storage',event => { if (!event.key || event.key === key) sync(); });
    window.addEventListener('pageshow',event => { if (event.persisted) sync(); });
    new MutationObserver(render).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
    render();
  }
  document.addEventListener('DOMContentLoaded',init,{once:true});
})();
