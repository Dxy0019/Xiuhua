// Shared by the storefront and the staff workspace.
(function(){
  'use strict';
  const key='xh-account-lang';
  const admin=!location.pathname.includes('/front/');
  const remember=()=>window.XHCookies?.allows('preferences')===true;
  const current=()=>{
    try {
      if(admin)return localStorage.getItem('xiuhua-admin-locale')==='ru'?'ru':'zh';
      const saved=localStorage.getItem(key);
      if(remember())return saved==='zh'?'zh':'ru';
      // Move the previous release's language to this tab until storage is allowed.
      if(saved){
        localStorage.removeItem(key);
        if(!sessionStorage.getItem(key))sessionStorage.setItem(key,saved);
      }
      return sessionStorage.getItem(key)==='zh'?'zh':'ru';
    }catch{return 'ru'}
  };
  function storeLanguage(lang){
    try {
      if(admin)localStorage.setItem('xiuhua-admin-locale',document.documentElement.lang);
      else if(remember()){
        sessionStorage.removeItem(key);
        localStorage.setItem(key,lang);
      }else{
        localStorage.removeItem(key);
        sessionStorage.setItem(key,lang);
      }
    }catch{/* Blocked storage must not break the current page. */}
  }
  const catalogRoot=new URL('../../',document.currentScript.src);
  let catalog;
  const locale={
    accountTitles:{
      zh:{profile:'个人资料',loyalty:'会员积分',addresses:'收货地址',orders:'我的订单',favorites:'我的收藏',privacy:'隐私设置'},
      ru:{profile:'Личная информация',loyalty:'Программа лояльности',addresses:'Адреса',orders:'Заказы',favorites:'Избранное',privacy:'Конфиденциальность'}
    },
    lang:current(),
    t(zh,ru){return this.lang==='zh'?zh:ru},
    save(value){
      this.lang=value==='ru'?'ru':'zh';
      document.documentElement.lang=this.t('zh-CN','ru');
      storeLanguage(this.lang);
    },
    message(text){
      if(!text)return '';
      const parts=String(text).split(' / ');
      if(parts.length===2 && /[一-龥]/.test(text) && /[а-яё]/i.test(text))
        return /[一-龥]/.test(parts[0])?this.t(...parts):this.t(parts[1],parts[0]);
      return text;
    },
    dishNames(){
      if(!catalog)catalog=(async()=>{
        const names={};
        for(let page=1;page<=20;page++){
          const url=new URL('xiaochixinxi/list?sort=id&order=asc&limit=100&page='+page,catalogRoot);
          const response=await fetch(url);
          const payload=await response.json();
          const rows=payload.data?.list;
          if(!Array.isArray(rows))break;
          for(const row of rows)names[row.id]={zh:row.xiaochimingcheng,ru:row.russianname};
          if(rows.length<100)break;
        }
        return names;
      })().catch(()=>({}));
      return catalog;
    },
    address(value){
      if(this.lang!=='zh')return value;
      return String(value||'').replace(/, кв\. /g,'，公寓 ').replace(/, этаж /g,'，楼层 ')
        .replace(/, подъезд /g,'，单元 ').replace(/, домофон /g,'，门禁 ').replace(', Комментарий: ','，备注：');
    },
    orderAddress(value){
      return this.address(value||'—').replace(/^外卖 \/ Доставка/,this.t('外卖','Доставка'))
        .replace(/^自取 \/ Самовывоз/,this.t('自取','Самовывоз'))
        .replace(/ \| Не звонить в домофон$/,this.t(' | 请勿按门铃',' | Не звонить в домофон'));
    }
  };
  window.XHLocale=locale;
  if(!admin)window.addEventListener('xh-cookie-change',()=>storeLanguage(locale.lang));
  document.documentElement.lang=locale.t('zh-CN','ru');
  window.addEventListener('pageshow',event=>{
    if(event.persisted && current()!==locale.lang)location.reload();
  });
  document.addEventListener('click',event=>{
    if(event.target.closest('[data-switch-language]')){
      locale.save(locale.t('ru','zh'));
      location.reload();
    }
  });
})();
