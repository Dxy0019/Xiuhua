(async function () {
 'use strict';
 const $ = id => document.getElementById(id);
 const admin = window.XiuhuaAdminMenuMode;
 const favoritesButton = $('headerFavorites');
 const favoriteDish = $('favoriteDish');
 const favorites = admin ? null : window.XiuhuaFavorites.create(XiuhuaShowcase.root, {
   onChange:syncFavorites, onError:XiuhuaShowcase.showToast
 });
 const liked = favorites?.ids;
 const labelsRequest = fetch(new URL('menu-categories/labels',XiuhuaShowcase.root),{cache:'no-store'})
   .then(response => response.ok ? response.json() : null)
   .then(result => result?.code === 0 ? result.data : {}).catch(() => ({}));
 const [items,categoryLabels]=await Promise.all([XiuhuaShowcase.menu(),labelsRequest]);
 const cards = items.map(item=>XiuhuaDishCard.create(item,categoryLabels));
 const menuList = $('menuList');
 menuList.replaceChildren(...cards);
 if (window.XiuhuaMenuAdmin) window.XiuhuaMenuAdmin(items, cards);
 const mobileLayout = window.matchMedia('(max-width:760px)');
 let current='';
 const categoryFilters=$('categoryFilters');
 const categories=new Map();
 for (const card of cards) {
   const key=card.dataset.categoryId;
   if (!categories.has(key)) {
     const heading=document.createElement('h3');
     heading.className='menu-category-heading';
     heading.textContent=XHLocale.t(card.dataset.category,card.dataset.categoryRu);
     categories.set(key,{heading,cards:[]});
   }
   categories.get(key).cards.push(card);
 }

 const groupedMenu=()=>mobileLayout.matches && !admin;
 function arrangeMenu(){
   current='';

   if (groupedMenu()) {
     const grouped=[...categories.values()].flatMap(group=>[group.heading,...group.cards]);
     menuList.replaceChildren(...grouped);
   } else {
     menuList.replaceChildren(...cards);
   }
   applyFilters();
 }
 function makeFilter(key,label){
   const button=document.createElement('button');
   button.type='button';
   button.dataset.category=key;
   button.textContent=label;
   button.setAttribute('aria-pressed',String(key===current));
   button.addEventListener('click',()=>{
     current=key;
     applyFilters();
     if (groupedMenu()) {
       const heading=categories.get(key)?.heading;
       const target=heading && !heading.hidden ? heading : $('menu');
       target.scrollIntoView({block:'start'});
     }
   });
   categoryFilters.append(button);
 }
 makeFilter('',XHLocale.t('全部','Все'));
 for (const [key,group] of categories) makeFilter(key,group.heading.textContent);
 mobileLayout.addEventListener('change',arrangeMenu);
 const categoryRail=$('categoryRail'),categoryPrev=$('categoryPrev'),categoryNext=$('categoryNext');
 function updateCategoryRail(){
   const max=Math.max(0,categoryFilters.scrollWidth-categoryFilters.clientWidth);
   const pos=Math.max(0,categoryFilters.scrollLeft);
   categoryPrev.disabled=pos<=2;
   categoryNext.disabled=pos>=max-2;
   categoryRail.dataset.more=String(!categoryNext.disabled);
 }
 function scrollCategories(direction){
   const distance=Math.max(100,Math.round(categoryFilters.clientWidth*.75));
   const behavior=window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth';
   if(typeof categoryFilters.scrollBy==='function')categoryFilters.scrollBy({left:direction*distance,behavior});
   else categoryFilters.scrollLeft+=direction*distance;
   updateCategoryRail();
 }
 categoryPrev.addEventListener('click',()=>scrollCategories(-1));
 categoryNext.addEventListener('click',()=>scrollCategories(1));
 categoryFilters.addEventListener('scroll',updateCategoryRail,{passive:true});
 window.addEventListener('resize',updateCategoryRail);
 if('ResizeObserver' in window)new ResizeObserver(updateCategoryRail).observe(categoryFilters);
 updateCategoryRail();
 function applyFilters() {
   const query = $('dishSearch').value.normalize('NFC').trim().toLocaleLowerCase();
   const onlyFavorites = !admin && favoritesButton.getAttribute('aria-pressed') === 'true';
   let count = 0;
   for (const card of cards) {
     const {id, categoryId:category, search} = card.dataset;
     card.hidden = (!groupedMenu() && current && category !== current) ||
       !search.includes(query) || (onlyFavorites && !liked.has(id));
     if (!card.hidden) count++;
   }
   for (const group of categories.values()) group.heading.hidden=group.cards.every(card=>card.hidden);
   for (const button of categoryFilters.children) {
     button.setAttribute('aria-pressed', String(button.dataset.category === current));
   }
   const plural = new Intl.PluralRules('ru').select(count);
   const itemLabel = {one:'позиция',few:'позиции',many:'позиций'}[plural];
   $('menuCount').textContent=XHLocale.t('共 '+count+' 项',count+' '+itemLabel);
   $('emptyResults').hidden=count!==0;
 }
 $('dishSearch').addEventListener('input',applyFilters);
 arrangeMenu();
 if (admin) return;
 function paintFavorite(button, active) {
   button.setAttribute('aria-pressed',String(active));
   if(!button.classList.contains('dish-favorite'))button.textContent=active?'♥':'♡';
   else button.setAttribute('aria-label',active?XHLocale.t('取消收藏','Убрать из избранного'):XHLocale.t('收藏菜品','В избранное'));
 }
 $('headerDishSearch').addEventListener('click',()=>{
   const search=$('dishSearch');
   search.scrollIntoView({block:'center'});
   search.focus({preventScroll:true});
 });
 favoritesButton.addEventListener('click',()=>{
   const active=favoritesButton.getAttribute('aria-pressed')!=='true';
   paintFavorite(favoritesButton,active);
   current='';
   $('dishSearch').value='';
   applyFilters();
   $('menu').scrollIntoView();
 });
 function syncFavorites(){
   cards.forEach(card=>{const button=card.querySelector('.dish-favorite');if(button)paintFavorite(button,liked.has(card.dataset.id));});
   const selected=XiuhuaDishCard.current();
  if(selected)paintFavorite(favoriteDish,liked.has(selected.dataset.id));
   applyFilters();
 }
 cards.forEach(card=>{
   const button=document.createElement('button');
   button.type='button';button.className='dish-favorite';
   button.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/></svg>';
   paintFavorite(button,liked.has(card.dataset.id));
   button.addEventListener('click',event=>{event.stopPropagation();favorites.toggle(card.dataset.id);});
   card.append(button);
 });
 favoriteDish.addEventListener('click',()=>{
   const selected = XiuhuaDishCard.current();
   if (selected) favorites.toggle(selected.dataset.id);
 });
 favorites.start();
 const dishId = new URLSearchParams(location.search).get('dish');
 const linkedCard = cards.find(card=>card.dataset.id===dishId);
 if (linkedCard) XiuhuaDishCard.open(linkedCard);
})();
