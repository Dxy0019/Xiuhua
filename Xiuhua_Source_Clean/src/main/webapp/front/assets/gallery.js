'use strict';
// Keep the poster visible while the menu loads. Add the available specials
// before measuring the snap positions or creating the wraparound slides.
function mountMobile(rail) {
  const gallery = rail.closest('.mobile-gallery');
  rail.setAttribute('aria-label',XHLocale.t('招牌菜轮播','Карусель фирменных блюд'));
  const dots = gallery.querySelector('.mobile-photo-dots');
  const slides = [...rail.children];
  const count = slides.length;
  const indicators = slides.map(() => dots.appendChild(document.createElement('span')));
  let page = 1;
  let settleTimer;
  let fadeTimer;
  let lastWidth = 0;
  let repositioning = null;
  let touching = false;

  if (count > 1) {
    for (const [slide, position] of [[slides.at(-1), 'afterbegin'], [slides[0], 'beforeend']]) {
      const clone = slide.cloneNode(true);
      if (slide.matches('button')) {
        clone.tabIndex = -1;
        clone.addEventListener('click',()=>slide.click());
        clone.querySelector('img').onerror = slide.querySelector('img').onerror;
      } else {
        clone.alt = '';
      }
      clone.setAttribute('aria-hidden', 'true');
      rail.insertAdjacentElement(position, clone);
    }
    const showIndicator = () => {
      const active = (page - 1 + count) % count;
      indicators.forEach((dot, index) => dot.classList.toggle('is-active', index === active));
    };
    const positionPage = () => {
      rail.scrollTo({left:page*rail.getBoundingClientRect().width, behavior:'instant'});
      repositioning = rail.scrollLeft;
      showIndicator();
    };
    const settle = () => {
      if (!rail.clientWidth || touching || rail.scrollLeft === repositioning) return;
      clearTimeout(settleTimer);
      page = Math.round(rail.scrollLeft / rail.clientWidth);
      if (page === 0 || page === count + 1) {
        page = page === 0 ? count : 1;
        positionPage();
      }
      clearTimeout(fadeTimer);
      fadeTimer = setTimeout(() => dots.classList.remove('is-visible'), 1000);
    };
    rail.addEventListener('scroll', () => {
      if (!rail.clientWidth) return;
      if (rail.scrollLeft === repositioning) return;
      repositioning = null;
      page = Math.round(rail.scrollLeft / rail.clientWidth);
      showIndicator();
      dots.classList.add('is-visible');
      clearTimeout(fadeTimer);
      clearTimeout(settleTimer);
      settleTimer = setTimeout(settle, 120);
    }, {passive:true});
    rail.addEventListener('scrollend', settle);
    rail.addEventListener('touchstart', () => { touching = true; }, {passive:true});
    for (const event of ['touchend', 'touchcancel']) {
      rail.addEventListener(event, () => {
        touching = false;
        clearTimeout(settleTimer);
        settleTimer = setTimeout(settle, 120);
      }, {passive:true});
    }
    const align = () => {
      const width = rail.clientWidth;
      if (!width) { lastWidth = 0; return; }
      if (width === lastWidth) return;
      lastWidth = width;
      page = ((page - 1 + count) % count) + 1;
      positionPage();
    };
    align();
    new ResizeObserver(align).observe(rail);
  }
}

// Keep the actual dish buttons (including their photo updates and click handlers).
// Only the strip moves during a gesture. Reposition slides offscreen after settling.
function mountSpecials(root) {
  const slides = [...root.children];
  const count = slides.length;
  const t = XHLocale.t.bind(XHLocale);
  root.setAttribute('role','region');
  root.setAttribute('aria-label',t('招牌菜轮播','Карусель фирменных блюд'));
  const viewport = document.createElement('div');
  viewport.className = 'special-window';
  const strip = document.createElement('div');
  strip.className = 'special-strip';
  strip.append(...slides);
  viewport.append(strip);
  root.append(viewport);
  if (count < 2) return;

  const dots = document.createElement('div');
  dots.className = 'special-dots';
  dots.setAttribute('aria-hidden','true');
  const indicators = slides.map(()=>dots.appendChild(document.createElement('span')));
  const status = document.createElement('span');
  status.className = 'menu-sr-only';
  status.setAttribute('aria-live','polite');
  root.append(dots,status);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const wrap = index => (index + count) % count;
  const translate = value => 'translate3d('+value*100+'%,0,0)';
  let page = 0, offset = 0, animation, queued = 0, fade;
  let drag, suppressClick = false;

  function indicate(index) {
    indicators.forEach((dot,i)=>dot.classList.toggle('is-active',i===index));
  }
  function reveal() {
    clearTimeout(fade);
    dots.classList.add('is-visible');
  }
  function align(step) {
    const refocus = slides[page] === document.activeElement;
    page = wrap(page + step);
    slides.forEach((slide,i)=>{
      const slot = wrap(i-page);
      slide.style.transform = translate(slot===count-1 ? -1 : slot);
      slide.inert = i!==page;
    });
    offset = 0;
    strip.style.transform = translate(0);
    indicate(page);
    if (refocus) slides[page].focus({preventScroll:true});
    if (step) status.textContent = (page+1)+' / '+count+' · '+slides[page].querySelector('strong').textContent;
  }
  align(0);

  function placeNeighbor(value) {
    // When just two specials are available the same neighbor serves both edges.
    if (count===2) slides[1-page].style.transform = translate(value>0 ? -1 : 1);
  }
  function move(step) {
    if (drag) return;
    if (animation) { queued = step; return; }
    reveal();
    placeNeighbor(step ? -step : offset);
    indicate(wrap(page+step));
    const finish = () => {
      animation = null;
      align(step);
      fade = setTimeout(()=>dots.classList.remove('is-visible'),1000);
      const next = queued;
      queued = 0;
      if (next) move(next);
    };
    const distance = Math.abs(offset+step);
    if (reduced.matches || distance < .002) return finish();
    const transition = strip.animate(
      [{transform:translate(offset)}, {transform:translate(-step)}],
      {duration:180+300*distance, easing:'cubic-bezier(.22,.75,.22,1)', fill:'forwards'}
    );
    animation = transition;
    transition.onfinish = () => {
      if (animation !== transition) return;
      transition.cancel();
      finish();
    };
  }
  for (const step of [-1,1]) {
    const arrow = document.createElement('button');
    arrow.type = 'button';
    arrow.className = 'special-arrow '+(step<0?'special-prev':'special-next');
    arrow.setAttribute('aria-label',step<0?t('上一张','Предыдущий слайд'):t('下一张','Следующий слайд'));
    arrow.addEventListener('click',()=>move(step));
    root.append(arrow);
  }
  root.addEventListener('keydown',event=>{
    if (event.key!=='ArrowLeft' && event.key!=='ArrowRight') return;
    event.preventDefault();
    move(event.key==='ArrowRight' ? 1 : -1);
  });

  viewport.addEventListener('pointerdown',event=>{
    if (!event.isPrimary || event.button!==0 || drag) return;
    suppressClick = false;
    // Capture on the button itself so a tap still activates it. Even a short
    // gesture that exits the top/bottom of the banner must receive pointerup.
    (event.target.closest('.special-slide') || viewport).setPointerCapture(event.pointerId);
    drag = {id:event.pointerId, start:event.clientX, startY:event.clientY, x:event.clientX, time:event.timeStamp,
      width:viewport.getBoundingClientRect().width, active:false};
  });
  viewport.addEventListener('pointermove',event=>{
    if (drag?.id!==event.pointerId) return;
    const dx = event.clientX-drag.start;
    if (!drag.active) {
      if (Math.abs(dx)<6) return;
      drag.active = true;
      if (animation) {
        // Grab a moving banner exactly where it is under the pointer.
        offset = new DOMMatrixReadOnly(getComputedStyle(strip).transform).m41 / drag.width;
        animation.cancel();
        animation = null;
        queued = 0;
      }
      drag.origin = offset;
      reveal();
    }
    drag.speed = (event.clientX-drag.x)/Math.max(1,event.timeStamp-drag.time);
    drag.time = event.timeStamp;
    drag.x = event.clientX;
    offset = Math.max(-1,Math.min(1,drag.origin+dx/drag.width));
    placeNeighbor(offset);
    strip.style.transform = translate(offset);
    indicate(wrap(page-Math.round(offset)));
  });
  function release(event) {
    if (!drag || (event.pointerId!=null && drag.id!==event.pointerId)) return;
    const gesture = drag;
    drag = null;
    if (!gesture.active) {
      suppressClick = event.type!=='pointerup' || Math.abs(event.clientY-gesture.startY)>8;
      return;
    }
    suppressClick = true;
    const flick = event.timeStamp-gesture.time<90 && Math.abs(gesture.speed)>.45;
    const advance = event.type==='pointerup' && (flick ?
      Math.sign(gesture.speed)===Math.sign(offset) && Math.abs(offset)>.025 : Math.abs(offset)>.14);
    move(advance ? -Math.sign(offset) : 0);
  }
  for (const type of ['pointerup','pointercancel','lostpointercapture']) viewport.addEventListener(type,release);
  window.addEventListener('blur',release);
  matchMedia('(max-width:760px)').addEventListener('change',release);
  viewport.addEventListener('click',event=>{
    if (event.detail && (suppressClick || animation)) {
      event.preventDefault();
      event.stopPropagation();
    }
    suppressClick = false;
  },true);

  // Group the inertia tail of one horizontal trackpad gesture into one change.
  let lastWheel = -Infinity, delta = 0, switched = false;
  root.addEventListener('wheel',event=>{
    if (event.ctrlKey || drag) return;
    const horizontal = event.shiftKey && !event.deltaX ? event.deltaY : event.deltaX;
    if (!horizontal || (!event.shiftKey && Math.abs(horizontal)<=Math.abs(event.deltaY))) return;
    event.preventDefault();
    if (event.timeStamp-lastWheel>160) { delta = 0; switched = false; }
    lastWheel = event.timeStamp;
    delta += horizontal * (event.deltaMode ? 30 : 1);
    if (!switched && Math.abs(delta)>=24) {
      switched = true;
      move(Math.sign(delta));
    }
  },{passive:false});
}
window.XiuhuaGallery = {mountSpecials,mountMobile};
