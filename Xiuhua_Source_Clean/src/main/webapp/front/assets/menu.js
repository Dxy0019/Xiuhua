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
 const categoryFilters = $('categoryFilters');
 const categoryRail = $('categoryRail');
 const categoryPrev = $('categoryPrev'), categoryNext = $('categoryNext');
 const search = $('dishSearch');
 const categories = new Map();
 const filters = new Map();
 let current = '';
 for (const card of cards) {
   const key = card.dataset.categoryId;
   if (!categories.has(key)) {
     const heading = document.createElement('h2');
     heading.className = 'menu-category-heading';
     heading.textContent = XHLocale.t(card.dataset.category,card.dataset.categoryRu);
     categories.set(key,{heading, cards:[]});
   }
   categories.get(key).cards.push(card);
 }
 menuList.replaceChildren(...(admin ? cards :
   [...categories.values()].flatMap(group=>[group.heading,...group.cards])));
 if (window.XiuhuaMenuAdmin) window.XiuhuaMenuAdmin(items, cards);

 // Link the restaurant photographs to dishes available in the current menu only.
 function specialButton(card,url,variant) {
   const button = document.createElement('button');
   button.type = 'button';
   button.className = 'dish-banner '+variant;
   button.dataset.special = card.dataset.chinese;
   const photo = document.createElement('img');
   photo.loading = 'lazy';
   photo.draggable = false;
   photo.dataset.dish = card.dataset.id;
   photo.src = XiuhuaImages.resolve(XiuhuaShowcase.items.get(card.dataset.id).meishitupian, XiuhuaShowcase.root) || url;
   photo.onerror = event=>{ if (event.target.src !== url) event.target.src = url; };
   photo.alt = '';
   const label = document.createElement('span');
   label.className = 'special-label';
   label.textContent = XHLocale.t('招牌推荐','Фирменное блюдо');
   const name = document.createElement('strong');
   name.textContent = card.querySelector('.dish-name').textContent.split(' (')[0];
   if (name.textContent.length>17) name.className = 'special-long';
   const price = document.createElement('span');
   price.className = 'special-price';
   price.textContent = card.querySelector('.dish-price').firstChild?.textContent || '';
   const action = document.createElement('span');
   action.textContent = XHLocale.t('查看详情','Подробнее');
   price.append(action);
   button.append(photo,label,name,price);
   button.addEventListener('click',()=>XiuhuaDishCard.open(card));
   return button;
 }
 function makeSpecials() {
   const row = document.createElement('div');
   row.className = 'menu-specials';
   const rail = document.querySelector('.mobile-photo-rail');
   for (const card of cards) {
     const url = XiuhuaShowcase.specialPhoto(card.dataset.chinese);
     if (!url) continue;
     row.append(specialButton(card,url,'special-slide'));
     rail.append(specialButton(card,url,'mobile-special'));
   }
   window.XiuhuaGallery.mountMobile(rail);
   if (row.childElementCount) {
     window.XiuhuaGallery.mountSpecials(row);
     menuList.before(row);
   }
   return row;
 }
 const specials = admin ? null : makeSpecials();

 // A photo upload or reset in another tab only needs to refresh the affected dish.
 const changes = XiuhuaImages.dishChanges(XiuhuaShowcase.root);
 const requests = new Map();
 if (changes) changes.onmessage = async ({data:id}) => {
   const item = XiuhuaShowcase.items.get(id);
   if (!item || !/^\d+$/.test(id)) return;
   const request = XiuhuaShowcase.api('menu/list?page=1&limit=1&id='+id,{cache:'no-store'});
   requests.set(id,request);
   try {
     const {data} = await request;
     const fresh = data.list.find(row=>String(row.id)===id);
     if (!fresh || requests.get(id)!==request) return;
     item.meishitupian = fresh.meishitupian;
     const card = cards.find(node=>node.dataset.id===id);
     const url = await XiuhuaDishCard.loadPhoto(card,item);
     if (url && requests.get(id)===request) {
       for (const photo of document.querySelectorAll('.dish-banner img[data-dish="'+id+'"]')) photo.src = url;
     }
   } catch {
     // Keep the last menu on screen if the connection is unavailable.
   } finally {
     if (requests.get(id)===request) requests.delete(id);
   }
 };

 function selectCategory(key) {
   if (current === key) return;
   filters.get(current).setAttribute('aria-pressed','false');
   current = key;
   const button = filters.get(key);
   button.setAttribute('aria-pressed','true');
   // Move the category list itself. Scrolling the document would move the dish being read.
   const viewport = categoryFilters.getBoundingClientRect();
   const box = button.getBoundingClientRect();
   if (box.left < viewport.left || box.right > viewport.right) {
     categoryFilters.scrollLeft += box.left - viewport.left - (viewport.width-box.width)/2;
   }
   if (box.top < viewport.top) categoryFilters.scrollTop += box.top - viewport.top;
   if (box.bottom > viewport.bottom) categoryFilters.scrollTop += box.bottom - viewport.bottom;
 }
 // Use category names, not array positions, so reordered and new categories keep a valid icon.
 const paths = new Map([
   ['', 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z'],
   ['凉菜', 'M2 12h20c-1 6-5 8-10 8s-9-2-10-8Z M6 12C2 7 6 4 11 8 M10 12c-1-6 4-10 10-9 0 5-2 8-5 9 M12 12l4-5'],
   ['热菜 · 肉类', 'M8 14c-2-4 0-8 4-10 4-2 9 0 9 5 0 6-6 10-11 7l-4 4c0 3-4 1-3-1-2-1-1-4 2-3l3-2Z M12 7q3-3 5-1'],
   ['海鲜', 'M7 12C12 5 18 5 22 12c-4 7-10 7-15 0Zm0 0L2 7v10l5-5Zm9-5q-4 5 0 10m1-6h.1 M10 9l2-5 4 3'],
   ['蔬菜与豆腐','M5 18C-2 6 14 6 20 3c1 13-6 20-15 15Zm-2 3 12-11 M10 14v-4m0 4h5'],
   ['汤类','M2 11h20c-1 5-5 8-10 8S3 16 2 11Zm6 10h8 M7 8c2-2-2-3 0-5m5 5c2-2-2-3 0-6m5 6c2-2-2-3 0-5'],
   ['面食与饺子','M2 12h20c-1 5-4 8-10 8s-9-3-10-8Zm6 0V6l13-4M7 8l14-2m-10 6V7m3 5v-5'],
   ['甜品','M4 11c0-2 1-4 4-4a4 4 0 0 1 8 0c3 0 4 2 4 4 0 3-3 4-5 2-2 2-4 2-6 0-2 2-5 1-5-2Zm1 3 2 7h10l2-7m-9 2 .5 5m3-5-.5 5']
 ]);
 function categoryIcon(name) {
   const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
   svg.setAttribute('viewBox','0 0 24 24');
   svg.setAttribute('aria-hidden','true');
   const path = document.createElementNS(svg.namespaceURI,'path');
   path.setAttribute('d',paths.get(name) || 'M2 18h20M4 15a8 8 0 0 1 16 0ZM12 7V4m-2 0h4');
   svg.append(path);
   return svg;
 }
 function makeFilter(key,label) {
   const button = document.createElement('button');
   button.type = 'button';
   button.dataset.category = key;
   button.textContent = label;
   if (!admin) button.prepend(categoryIcon(categories.get(key)?.cards[0].dataset.category || ''));
   button.setAttribute('aria-pressed',String(key===current));
   button.addEventListener('click',()=>{
     selectCategory(key);
     if (admin) return applyFilters();
     const target = categories.get(key)?.heading || $('menu');
     target.scrollIntoView({block:'start'});
   });
   filters.set(key,button);
   categoryFilters.append(button);
 }
 makeFilter('',XHLocale.t('全部','Все'));
 for (const [key,group] of categories) makeFilter(key,group.heading.textContent);

 function updateCategoryRail() {
   const max = Math.max(0,categoryFilters.scrollWidth-categoryFilters.clientWidth);
   const pos = Math.max(0,categoryFilters.scrollLeft);
   categoryPrev.disabled = pos<=2;
   categoryNext.disabled = pos>=max-2;
   categoryRail.dataset.more = String(!categoryNext.disabled);
 }
 function scrollCategories(direction) {
   const distance = Math.max(100,Math.round(categoryFilters.clientWidth*.75));
   const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth';
   categoryFilters.scrollBy({left:direction*distance,behavior});
 }
 categoryPrev.addEventListener('click',()=>scrollCategories(-1));
 categoryNext.addEventListener('click',()=>scrollCategories(1));
 categoryFilters.addEventListener('scroll',updateCategoryRail,{passive:true});
 new ResizeObserver(updateCategoryRail).observe(categoryFilters);

 let pending = false;
 function trackSection() {
   if (pending || admin) return;
   pending = true;
   requestAnimationFrame(()=>{
     pending = false;
     const first = menuList.querySelector('.menu-category-heading:not([hidden])');
     if (!first) return selectCategory('');
     const line = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop)
       + parseFloat(getComputedStyle(first).scrollMarginTop) + 2;
     // A short final section can reach the page end before it reaches the header.
     const atEnd = window.scrollY > 0 &&
       window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 1;
     let key = '';
     for (const [id,group] of categories) {
       if (group.heading.hidden) continue;
       if (!atEnd && group.heading.getBoundingClientRect().top > line) break;
       key = id;
     }
     selectCategory(key);
   });
 }
 function applyFilters() {
   const query = search.value.normalize('NFC').trim().toLocaleLowerCase();
   const onlyFavorites = !admin && favoritesButton.getAttribute('aria-pressed') === 'true';
   let count = 0;
   for (const card of cards) {
     const {id, categoryId:category, search:terms} = card.dataset;
     card.hidden = (admin && current && category !== current) ||
       !terms.includes(query) || (onlyFavorites && !liked.has(id));
     if (!card.hidden) count++;
   }
   if (!admin) {
     specials.hidden = !!query || onlyFavorites;
     $('menu-title').textContent = onlyFavorites ? XHLocale.t('喜欢','Избранное') : XHLocale.t('菜单','Меню');
     for (const [key,group] of categories) {
       const visible = group.cards.filter(card=>!card.hidden).length;
       group.heading.hidden = !visible;
       group.heading.dataset.count = visible;
       filters.get(key).hidden = !visible;
     }
     trackSection();
   }
   const plural = new Intl.PluralRules('ru').select(count);
   const itemLabel = {one:'позиция',few:'позиции',many:'позиций'}[plural];
   $('menuCount').textContent=XHLocale.t('共 '+count+' 项',count+' '+itemLabel);
   $('emptyResults').hidden=count!==0;
   updateCategoryRail();
 }
 search.addEventListener('input',()=>{
   applyFilters();
   if (!admin && $('menu').getBoundingClientRect().top < 0) {
     $('menu').scrollIntoView({behavior:'instant'});
   }
 });
 applyFilters();
 if (admin) return;
 window.addEventListener('scroll',trackSection,{passive:true});
 window.addEventListener('resize',trackSection);
 const sidebar = $('menu').querySelector('.menu-tools');
 const hint = $('menuHint');
 const content = menuList.parentElement;
 const layout = new ResizeObserver(()=>{
   // Keep the sticky sidebar in its grid row when the last visible group is short.
   // Measure through the hint only, excluding any space added on a previous resize.
   const last = [...menuList.querySelectorAll('.menu-category-heading:not([hidden])')].at(-1);
   if (sidebar.offsetHeight && last) {
     const tail = hint.getBoundingClientRect().bottom + parseFloat(getComputedStyle(hint).marginBottom)
       - last.getBoundingClientRect().top;
     content.style.setProperty('--menu-end-space',Math.max(0,Math.ceil(sidebar.offsetHeight-tail))+'px');
   } else {
     content.style.removeProperty('--menu-end-space');
   }
   trackSection();
 });
 for (const element of [menuList,sidebar,hint]) layout.observe(element);
 function paintFavorite(button, active) {
   button.setAttribute('aria-pressed',String(active));
   if (button === favoriteDish) button.textContent=active?'♥':'♡';
   if (button !== favoritesButton) button.setAttribute('aria-label',active?XHLocale.t('取消收藏','Убрать из избранного'):XHLocale.t('收藏菜品','В избранное'));
 }
 $('headerDishSearch').addEventListener('click',()=>{
   $('menu').scrollIntoView({block:'start'});
   search.focus({preventScroll:true});
 });
 favoritesButton.addEventListener('click',()=>{
   const active=favoritesButton.getAttribute('aria-pressed')!=='true';
   paintFavorite(favoritesButton,active);
   selectCategory('');
   search.value='';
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
