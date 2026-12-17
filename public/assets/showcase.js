/* V14.2 SHOWCASE — static menu, no customer sessions or transaction API calls. */
(function(){
 'use strict';
 const $=id=>document.getElementById(id);
 const cards=Array.from(document.querySelectorAll('.dish-card'));
 const extensions=['jpg','png','webp','jpeg','JPG','PNG','WEBP','JPEG'];
 const imageCache=new Map();
 function imageCandidates(card){return JSON.parse(card.dataset.imageKeys).flatMap(key=>extensions.map(ext=>'./assets/dishes/'+encodeURIComponent(key)+'.'+ext));}
 function resolveImage(card){
   if(imageCache.has(card.dataset.id))return imageCache.get(card.dataset.id);
   const promise=(async()=>{for(const url of imageCandidates(card)){const valid=await new Promise(resolve=>{const img=new Image();img.onload=()=>resolve(true);img.onerror=()=>resolve(false);img.src=url;});if(valid)return url;}return null;})();
   imageCache.set(card.dataset.id,promise);return promise;
 }
 function paintImage(slot,url,alt){
   slot.querySelectorAll('img').forEach(img=>img.remove());slot.classList.remove('has-image');
   if(!url)return;const img=document.createElement('img');img.alt=alt;img.decoding='async';
   img.onload=()=>{if(img.isConnected)slot.classList.add('has-image');};img.onerror=()=>{img.remove();slot.classList.remove('has-image');};
   slot.insertBefore(img,slot.firstChild);img.src=url;
 }
 function loadCard(card){if(card.dataset.imageLoaded)return;card.dataset.imageLoaded='1';resolveImage(card).then(url=>paintImage(card.querySelector('.dish-photo'),url,card.querySelector('.dish-name').textContent));}
 const imgObserver='IntersectionObserver' in window?new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting){imgObserver.unobserve(e.target);loadCard(e.target);}}),{rootMargin:'180px'}):null;
 cards.forEach(card=>imgObserver?imgObserver.observe(card):loadCard(card));
 let current='';const categoryFilters=$('categoryFilters');const categories=new Map(cards.map(c=>[c.dataset.category,c.dataset.categoryRu]));
 function makeFilter(key,cn,ru){const b=document.createElement('button');b.type='button';b.dataset.category=key;b.setAttribute('aria-pressed',String(key===current));b.append(document.createTextNode(cn));const sub=document.createElement('small');sub.lang='ru';sub.textContent=ru;b.append(sub);b.addEventListener('click',()=>{current=key;applyFilters();});categoryFilters.append(b);}
 makeFilter('','全部','Все');categories.forEach((ru,cn)=>makeFilter(cn,cn,ru));
 function applyFilters(){const query=$('dishSearch').value.normalize('NFC').trim().toLocaleLowerCase();let count=0;cards.forEach(card=>{const hay=(card.querySelector('.dish-name').textContent+' '+card.querySelector('.dish-description').textContent+' '+JSON.parse(card.dataset.imageKeys).join(' ')).normalize('NFC').toLocaleLowerCase();const show=(!current||card.dataset.category===current)&&hay.includes(query);card.hidden=!show;if(show)count++;});categoryFilters.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.category===current)));$('menuCount').textContent='共 '+count+' 项 / '+count+' '+(count%100>=11&&count%100<=14?'позиций':count%10===1?'позиция':count%10>=2&&count%10<=4?'позиции':'позиций');$('emptyResults').hidden=count!==0;}
 $('dishSearch').addEventListener('input',applyFilters);applyFilters();
 const dialog=$('dishDialog');let selected=null, previousFocus=null;
 function openDish(card){selected=card;previousFocus=document.activeElement;const title=card.querySelector('.dish-name').textContent;$('dialogTitle').textContent=title;$('dialogRussian').textContent=card.querySelector('.dish-description').textContent;paintImage($('dialogImage'),null,title);if(typeof dialog.showModal==='function'){dialog.showModal();}else{dialog.setAttribute('open','');}resolveImage(card).then(url=>{if(selected===card&&dialog.open)paintImage($('dialogImage'),url,title);});}
 function closeDish(){if(typeof dialog.close==='function')dialog.close();else{dialog.removeAttribute('open');selected=null;previousFocus?.focus();}}
 cards.forEach(card=>card.querySelectorAll('.dish-photo,.dish-detail').forEach(b=>b.addEventListener('click',()=>openDish(card))));$('dialogClose').addEventListener('click',closeDish);dialog.addEventListener('click',e=>{if(e.target===dialog)closeDish();});dialog.addEventListener('close',()=>{selected=null;previousFocus?.focus();});
 const toggle=document.querySelector('.mobile-menu-toggle'),nav=$('mainNav');toggle.addEventListener('click',()=>toggle.setAttribute('aria-expanded',String(nav.classList.toggle('open'))));nav.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>{nav.classList.remove('open');toggle.setAttribute('aria-expanded','false');}));
 $('year').textContent=new Date().getFullYear();
 if('IntersectionObserver' in window&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches){document.documentElement.classList.add('js-ready');const observer=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting){e.target.classList.add('visible');observer.unobserve(e.target);}}),{threshold:.04});document.querySelectorAll('.reveal').forEach(n=>observer.observe(n));}
})();
