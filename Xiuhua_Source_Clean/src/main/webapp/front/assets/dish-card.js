(function () {
 'use strict';
 const $ = id => document.getElementById(id);
 const { items, imageKeys, image, bindCartControl, openCart } = XiuhuaShowcase;
 const dialog = $('dishDialog');
 let selected, previousFocus;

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
     weight.textContent=XHLocale.t(portion.replace(/\s*г$/,' 克').replace(/\s*мл$/,' 毫升'),portion.replace(/克$/,' г').replace(/毫升$/,' мл'));
     node.append(weight);
   }
   node.hidden=!price;
 }
 function paintImage(slot,url,alt,lazy=false){
   slot.querySelector('img')?.remove();
   if (!url) return;
   const img = document.createElement('img');
   img.alt = alt;
   img.decoding = 'async';
   if (lazy) img.loading='lazy';
   img.onload=()=>img.classList.add('loaded');
   img.onerror=()=>img.remove();
   slot.append(img);
   img.src=url;
 }
 async function loadPhoto(card,item) {
   const source = item.meishitupian;
   const url = await image(item);
   if (source !== item.meishitupian) return;
   const title = card.querySelector('.dish-name').textContent;
   paintImage(card.querySelector('.dish-photo'),url,title,true);
   // A deep link can open before the photo index has arrived.
   if (selected === card && dialog.open) paintImage($('dialogImage'),url,title);
   return url;
 }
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
   loadPhoto(card,item);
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
   dialog.querySelector('.dialog-label').hidden=!description;
   if (!window.XiuhuaAdminMenuMode) openCart(item);
   const url=card.querySelector('.dish-photo img')?.src;
   paintImage($('dialogImage'),url,title);
   dialog.showModal();
 }
 $('dialogClose').addEventListener('click',()=>dialog.close());
 dialog.addEventListener('click',event=>{ if(event.target===dialog) dialog.close(); });
 dialog.addEventListener('close',()=>{ selected=null; previousFocus?.focus({preventScroll:true}); });
 window.XiuhuaDishCard = { create, open, loadPhoto, current:()=>selected };
})();
