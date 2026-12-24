// Localize static labels once, before mounting Vue or rendering menu data.
(function(){
 const L=XHLocale;
 const zh=L.lang==='zh';
 const copy={
 'Ресторан Сюхуа':'秀华餐厅','Главная':'首页','О нас':'关于我们','О НАС':'关于我们','Меню':'菜单','Контакты':'联系我们','Бронирование':'餐桌预订','Готовим с душой':'用心烹饪',
 'Настоящий вкус Китая':'地道中国味','Смотреть меню':'浏览菜单','ДАЛЕЕ':'向下浏览','Острое и не очень':'辣与不辣，','на одном столе':'一桌尽享',
 'Перейти к меню':'查看菜单','В каждом блюде —':'一菜一味，','частичка души':'皆是用心','Баклажаны, ради которых стоит зайти':'值得专程前来品尝的茄子','Наши блюда':'探索菜品',
 'Режим работы':'营业时间','Ежедневно: 09:30–21:30':'每天 09:30–21:30','Адрес ресторана':'餐厅地址','Санкт-Петербург,':'圣彼得堡','Аптекарская набережная, 12':'药剂师河滨路 12 号','На карте':'查看地图','Электронная почта':'电子邮箱',
 'Вкусная еда · прекрасные моменты':'一桌好味，一段好时光','До встречи в ресторане Сюхуа':'期待与你，在秀华相见。','Личная информация':'个人资料','Программа лояльности':'会员积分','Адреса':'收货地址','Заказы':'我的订单','Выйти':'退出登录','Б 0':'0 积分',
 'Правовая информация':'法律信息','Реквизиты организации':'公司信息','На главную':'返回首页','Полное наименование':'公司全称','Сокращённое наименование':'公司简称','Юридический адрес':'注册地址','Генеральный директор':'总经理','ИНН':'纳税人识别号','КПП':'税务登记代码','ОГРН':'国家注册号',
 'Бронирование столиков':'餐桌预订','Блюда ресторана Сюхуа':'秀华餐厅菜品','Блюда, приготовленные с заботой':'用心烹饪的菜品','Изысканные блюда китайской кухни':'精致中餐','Ресторан Сюхуа — логотип':'秀华餐厅标志',
 'Вход по телефону':'手机号登录。','Добро пожаловать!':'欢迎回来。','Сменить пароль':'修改密码。','Регистрация':'从这一餐开始。',
 'Минимум 8 символов':'至少8位','Повторите пароль':'再次输入密码','Вход и регистрация':'登录或注册','Главная — Ресторан Сюхуа':'秀华餐厅首页',
 'Личный кабинет':'个人中心','Панель управления':'管理系统','На сайт ресторана ↗':'返回餐厅网站 ↗','Показать':'显示','Показать пароль':'显示密码',
 'Профиль':'个人信息管理','Редактирование профиля':'编辑个人信息','Данные профиля':'个人信息信息','Логин':'用户名','Сохранить':'提交','Пароль':'修改密码管理','Изменение пароля':'编辑修改密码','Новый пароль':'新密码','Текущий пароль':'原密码','Подтверждение пароля':'确认密码','Смена пароля':'修改密码信息',
 'Вход':'登录','Регистрация в ресторане':'顾客注册','Вход в панель управления':'管理系统登录','Меню и контакты':'菜单与联系方式'
 };
 const reverse=Object.fromEntries(Object.entries(copy).map(([ru,cn])=>[cn,ru]));
 function translate(value){
   const key=value.trim().replace(/ ·$/,'');
   const label=(zh?copy:reverse)[key] || L.message(key);
   return key?value.replace(value.trim(),label):value;
 }
 for(const section of document.querySelectorAll('[data-static-copy]')){
   const walker=document.createTreeWalker(section,NodeFilter.SHOW_TEXT);
   while(walker.nextNode()){
     const n=walker.currentNode;
     if(!n.parentElement.closest('script,style,template,svg,[translate="no"],[lang="zh-CN"]:not(html),[data-switch-language]') && !n.data.includes('{{'))n.data=translate(n.data);
   }
   for(const el of section.querySelectorAll('[placeholder],[aria-label],[alt],[data-label],[title]')){
     for(const attr of ['placeholder','aria-label','alt','data-label','title']){
       if(el.hasAttribute(attr))el.setAttribute(attr,translate(el.getAttribute(attr)));
     }
   }
 }
 const meta=document.querySelector('meta[name=description]');
 if(zh && meta)meta.content=document.querySelector('#menuList')?'秀华餐厅 · 圣彼得堡中餐菜单、餐桌预订及联系方式。':document.title+' · 秀华餐厅';
 const button=document.querySelector('[data-switch-language]');
 if(button){
   button.textContent=zh?'Русский':'中文';
   button.lang=zh?'ru':'zh-CN';
   button.setAttribute('aria-label',L.t('切换到俄语','Переключить на китайский'));
 }
 document.documentElement.removeAttribute('data-localizing');
})();
