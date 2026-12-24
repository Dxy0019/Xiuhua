(function () {
  'use strict';
  const frame = document.getElementById('moduleFrame');
  const workspace = document.getElementById('moduleContent');
  const overview = document.getElementById('overviewContent');
  const heading = document.getElementById('moduleTitle');
  const orderWorkspace = document.getElementById('adminOrderWorkspace');
  const ordersPath = new URL('jsp/modules/orders/list.jsp', homeUrl()).pathname;
  function homeUrl() { return new URL(document.body.dataset.context, location.origin); }
  const status = document.getElementById('moduleStatus');
  const links = [...document.querySelectorAll('.navigation a'), ...document.querySelectorAll('.account a')];
  const home = new URL(document.body.dataset.context + 'index.jsp', location.origin);
  const login = new URL('jsp/login.jsp', home);
  let current = null;
  let observer;

  const crumb=document.getElementById('currentPage');
  const menus=document.querySelectorAll('.admin-bar details');
  document.addEventListener('click',event=>{
    for(const menu of menus)if(!menu.querySelector('summary').contains(event.target))menu.open=false;
  });
  document.addEventListener('keydown',event=>{
    if(event.key==='Escape') for(const menu of menus)if(menu.open){
      menu.open=false;
      menu.querySelector('summary').focus();
    }
  });
  function activate(link) {
    crumb.textContent=link.textContent.trim();
    if(matchMedia('(max-width: 860px)').matches && link.closest('.navigation')){
      link.scrollIntoView({block:'nearest',inline:'nearest'});
    }
    for (const entry of links) entry.removeAttribute('aria-current');
    link.setAttribute('aria-current', 'page');
  }
  function showOverview() {
    current = null;
    window.XiuhuaAdminData.close();
    observer?.disconnect();
    workspace.hidden = true;
    orderWorkspace.hidden = true;
    overview.hidden = false;
    frame.removeAttribute('src');
    activate(links[0]);
  }
  function openModule(url, link) {
    observer?.disconnect();
    current = link;
    activate(link);
    heading.textContent = link.textContent.trim();
    frame.title = heading.textContent;
    const nativeOrder = url.pathname === ordersPath;
    orderWorkspace.hidden = !nativeOrder;
    const nativeData = window.XiuhuaAdminData.supports(url.searchParams.get('section'));
    if (!nativeData) window.XiuhuaAdminData.close();
    frame.hidden = nativeOrder || nativeData;
    overview.hidden = true;
    workspace.hidden = false;
    if (nativeData) {
      frame.removeAttribute('src');
      status.hidden = true;
      window.XiuhuaAdminData.open(url.searchParams.get('section'));
      return;
    }
    if (nativeOrder) {
      frame.removeAttribute('src');
      status.hidden = true;
      window.dispatchEvent(new CustomEvent('xiuhua:orders-open', {detail:url.search}));
      return;
    }
    status.textContent = document.documentElement.lang === 'ru' ? 'Загрузка…' : '正在加载…';
    status.hidden = false;
    frame.classList.remove('menu-frame');
    frame.style.height = '';
    frame.style.visibility = 'hidden';
    frame.src = url.href;
    overview.hidden = true;
    workspace.hidden = false;
  }
  function route(url) {
    if (url.origin !== home.origin) return null;
    if (url.pathname === home.pathname) {
      const section = url.searchParams.get('section');
      return section ? links.slice(1).find(link => new URL(link.href).searchParams.get('section') === section) : links[0];
    }
    return links.find(link => new URL(link.href).pathname === url.pathname);
  }
  function navigate(event, embedded) {
    const link = event.target.closest('a[href]');
    if (!link || event.defaultPrevented || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    if (link.getAttribute('href')?.startsWith('#') && link !== links[0]) return;
    if (!embedded && !overview.contains(link) && !links.includes(link) && !link.closest('.brand,.admin-home')) return;
    const url = new URL(link.href);
    const target = route(url);
    if (!target) return;
    if (embedded && target === current && frame.contentWindow.location.href === url.href) return;
    event.preventDefault();
    if (target === current && !frame.hidden && frame.src === url.href) {
      const loadedUrl = frame.contentDocument?.URL;
      if (!status.hidden || loadedUrl === url.href) return;
    }
    if (target === links[0]) showOverview();
    else openModule(url,target);
  }
  document.addEventListener('click', event => navigate(event,false));
  document.querySelector('.locale').addEventListener('click', () => {
    crumb.textContent=(current || links[0]).textContent.trim();
    if (!current) return;
    heading.textContent = current.textContent.trim();
    frame.title = heading.textContent;
    if(!frame.hidden && frame.hasAttribute('src') && frame.contentDocument?.documentElement.lang!==document.documentElement.lang)frame.contentWindow.location.reload();
    window.dispatchEvent(new Event('xiuhua:admin-locale'));
  });
  frame.addEventListener('load', () => {
    if (!current || frame.hidden) return;
    const doc = frame.contentDocument;
    if (!doc) {
      status.textContent = document.documentElement.lang === 'ru' ? 'Страница недоступна' : '页面无法加载';
      status.hidden = false;
      return;
    }
    const url = new URL(doc.URL);
    if (url.href === 'about:blank') return;
    if (url.pathname === login.pathname) { location.replace(login.href); return; }
    if (url.pathname === home.pathname) { showOverview(); return; }
    const style = doc.createElement('style');
    style.textContent = [
      'html,body{height:auto!important;min-height:0!important;background:transparent!important}',
      'body{margin:0!important}',
      '.loading,.top-brand,.menu-nav,.breadcrumb-bar,.back-to-top,.xho-footer,.xho-hero,.site-header,.site-footer,main#main>section:not(#menu),#menuAdminToolbar a{display:none!important}',
      '.wrapper,#content,main#main{margin:0!important;padding:0!important;width:100%!important;min-height:0!important}',
      '#content>.container,.xho-workspace{width:100%!important;max-width:none!important;margin:0!important;padding:0!important}',
      '#menu{padding-top:0!important}'
    ].join('');
    doc.head.append(style);
    doc.addEventListener('click', event => navigate(event,true));
    function fit() {
      const height = Math.max(360, doc.body.offsetHeight + 20);
      if (frame.style.height !== height + 'px') frame.style.height = height + 'px';
    }
    observer?.disconnect();
    // A native dialog centers inside its own viewport. Keep the menu frame
    // viewport-sized so its dialog never centers halfway down the dish list.
    const menuFrame = !!doc.getElementById('menuAdminDialog');
    frame.classList.toggle('menu-frame', menuFrame);
    if (menuFrame) {
      frame.style.height = '';
    } else {
      observer = new ResizeObserver(fit);
      observer.observe(doc.body);
      fit();
    }
    status.hidden = true;
    frame.style.visibility = 'visible';
  });
  activate(links[0]);
  const initial = route(new URL(location.href));
  if (initial && initial !== links[0]) openModule(new URL(initial.href), initial);
})();
