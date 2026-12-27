(function () {
 'use strict';
 const $ = id => document.getElementById(id);
 const { items, imageKeys, image, bindCartControl, openCart } = XiuhuaShowcase;
 const dialog = $('dishDialog');
 let selected, previousFocus;
 const imageCache = new Map();

 const rubleFormatter=new Intl.NumberFormat('ru-RU',{style:'currency',currency:'RUB',minimumFractionDigits:0,maximumFractionDigits:2});
 function formatDishPrice(card){
   const raw=(card.dataset.price||'').trim();
   if(!/^\d+(?:\.\d{1,2})?$/.test(raw))return '';
   const value=Number(raw);
   return Number.isFinite(value)&&value>0&&value<=Number.MAX_SAFE_INTEGER?rubleFormatter.format(value):'';
 }
 function renderPrice(card,node){
   const price=formatDishPrice(card);
   const portion=card.dataset.portion?.trim();
   node.textContent=price;
   if(price && portion){
     const weight=document.createElement('span');
     weight.className='dish-weight';
     weight.textContent=' · '+XHLocale.t(portion.replace(/\s*г$/,' 克').replace(/\s*мл$/,' 毫升'),portion.replace(/克$/,' г').replace(/毫升$/,' мл'));
     node.append(weight);
   }
   node.hidden=!price;
 }
 function resolveImage(card) {
   const id = card.dataset.id;
   if (!imageCache.has(id)) imageCache.set(id, image(items.get(id)));
   return imageCache.get(id);
 }
 function paintImage(slot,url,alt){
   slot.querySelectorAll('img').forEach(img=>img.remove());slot.classList.remove('has-image');
   if(!url)return;const img=document.createElement('img');img.alt=alt;img.decoding='async';
   img.onload=()=>{if(img.isConnected)slot.classList.add('has-image');};img.onerror=()=>{img.remove();slot.classList.remove('has-image');};
   slot.insertBefore(img,slot.firstChild);img.src=url;
 }
 function loadCard(card) {
   const name = card.querySelector('.dish-name').textContent;
   resolveImage(card).then(url => paintImage(card.querySelector('.dish-photo'),url,name));
 }
 const observer = 'IntersectionObserver' in window ? new IntersectionObserver(entries => {
   for (const entry of entries) {
     if (!entry.isIntersecting) continue;
     observer.unobserve(entry.target);
     loadCard(entry.target);
   }
 }, { rootMargin:'180px' }) : null;

 function create(item,categoryLabels) {
   const card=$('dishCardTemplate').content.firstElementChild.cloneNode(true);
   card.dataset.id=String(item.id);
   card.dataset.categoryId=String(item.categoryId);
   card.dataset.category=item.xiaochileixing||'其他';
   card.dataset.categoryRu=(Object.hasOwn(categoryLabels,card.dataset.category) && categoryLabels[card.dataset.category]) || item.russiancategory || card.dataset.category;
   card.dataset.price=String(item.price??'');
   card.dataset.search=[...imageKeys(item),item.russianname].join(' ').normalize('NFC').toLocaleLowerCase();
   card.querySelector('.dish-name').textContent=XHLocale.t(item.xiaochimingcheng,item.russianname||item.xiaochimingcheng);
   card.querySelector('.dish-photo').setAttribute('aria-label',XHLocale.t('查看详情：','Подробнее: ')+card.querySelector('.dish-name').textContent);
   card.dataset.chinese=item.xiaochimingcheng;
   card.dataset.portion=String(item.portiontext||'').trim();
   if (!window.XiuhuaAdminMenuMode) bindCartControl(card.querySelector('.cart-control'), item);
   renderPrice(card,card.querySelector('.dish-price'));
   card.querySelector('.dish-photo').addEventListener('click',()=>open(card));
   if (observer) observer.observe(card);
   else loadCard(card);
   return card;
 }

 function open(card) {
   selected = card;
   previousFocus = document.activeElement;
   const title = card.querySelector('.dish-name').textContent;
   $('dialogTitle').textContent = title;
   renderPrice(card,$('dialogPrice'));
   const item = items.get(card.dataset.id);
   const description=String(item.jianjie||'').replace(/<[^>]*>/g,' ').split(/\s+\/\s+|\n/).filter(line=>XHLocale.lang==='zh'?!/[а-яё]/i.test(line):!/[一-龥]/.test(line)).join(' ').trim();
   $('dialogDescription').textContent=description;
   $('dialogDescription').hidden=!description;

   const active = card.querySelector('.dish-favorite')?.getAttribute('aria-pressed') === 'true';
   $('favoriteDish').setAttribute('aria-pressed',String(active));
   $('favoriteDish').textContent = active ? '♥' : '♡';
   if (!window.XiuhuaAdminMenuMode) openCart(item);
   paintImage($('dialogImage'),null,title);
   dialog.showModal();
   resolveImage(card).then(url => {
     if (selected === card && dialog.open) paintImage($('dialogImage'),url,title);
   });
 }
 $('dialogClose').addEventListener('click',()=>dialog.close());
 dialog.addEventListener('click',event=>{ if(event.target===dialog) dialog.close(); });
 dialog.addEventListener('close',()=>{ selected=null; previousFocus?.focus(); });
 window.XiuhuaDishCard = { create, open, current:()=>selected };
})();
