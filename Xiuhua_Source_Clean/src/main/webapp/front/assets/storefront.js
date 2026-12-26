'use strict';
document.title=XHLocale.t('秀华餐厅 · 菜单与联系方式','Ресторан Сюхуа · Меню и контакты');
document.documentElement.setAttribute('data-localizing','');
window.addEventListener('DOMContentLoaded',()=>document.documentElement.removeAttribute('data-localizing'));
window.XiuhuaAdminMenuMode = new URLSearchParams(location.search).get('view')?.startsWith('menu-admin')
   || (sessionStorage.getItem('accountTableName') === 'users' && !!sessionStorage.getItem('token'));
 if (window.XiuhuaAdminMenuMode) document.documentElement.classList.add('admin-menu-mode');
