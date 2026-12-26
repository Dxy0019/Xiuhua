'use strict';
{
  const gallery = document.querySelector('.mobile-gallery');
  const rail = gallery.querySelector('.mobile-photo-rail');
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
      const clone = slide.cloneNode();
      clone.alt = '';
      clone.setAttribute('aria-hidden', 'true');
      rail.insertAdjacentElement(position, clone);
    }
    const showIndicator = () => {
      const active = (page - 1 + count) % count;
      indicators.forEach((dot, index) => dot.classList.toggle('is-active', index === active));
    };
    const positionPage = () => {
      repositioning = page * rail.clientWidth;
      rail.scrollTo({left:repositioning, behavior:'instant'});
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
    new ResizeObserver(() => {
      const width = rail.clientWidth;
      if (!width || width === lastWidth) return;
      lastWidth = width;
      page = ((page - 1 + count) % count) + 1;
      positionPage();
    }).observe(rail);
  }
}

(function () {
  'use strict';
  function initHero() {
    var hero = document.getElementById('top');
    var header = document.getElementById('siteHeader');
    var list = document.getElementById('menuList');
    if (!hero || !header || !list) return;
    var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var target = 0, current = 0, ticking = false;
    var raf = window.requestAnimationFrame.bind(window);
    function clamp(x) { return Math.max(0, Math.min(1, x)); }
    function smoothstep(x) { x=clamp(x); return x*x*(3-2*x); }
    function updateHeader() { header.classList.toggle('is-scrolled', window.scrollY > 28); }
    function paint(y) {
      if (reduceMotion || window.innerWidth <= 760) return;
      var h = window.innerHeight || 800;
      var progress = smoothstep((y - h * .04) / (h * .94));
      var textProgress = smoothstep(y / (h * .64));
      hero.style.setProperty('--hero-opacity', String(Math.max(0, 1 - progress)));
      hero.style.setProperty('--hero-content-opacity', String(Math.max(0, 1 - textProgress)));
      hero.style.setProperty('--hero-pan', Math.min(y * .16, 145).toFixed(1) + 'px');
      hero.style.setProperty('--hero-text-y', Math.min(y * .085, 55).toFixed(1) + 'px');
      hero.style.setProperty('--hero-wash', String(.16 + .84 * progress));
    }
    function frame() {
      current += (target - current) * .18;
      if (Math.abs(target-current) < .25) current=target;
      paint(current);
      if (current !== target) raf(frame);
      else ticking=false;
    }
    function onScroll() {
      updateHeader();
      target = Math.max(0, -hero.getBoundingClientRect().top);
      if (!reduceMotion && !ticking) { ticking=true; raf(frame); }
    }
    onScroll();
    window.addEventListener('scroll', onScroll, {passive:true});
    window.addEventListener('resize', onScroll, {passive:true});
  }
  initHero();
  if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    document.documentElement.classList.add('js-ready');
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('visible');
        observer.unobserve(entry.target);
      });
    }, { threshold: .04 });
    document.querySelectorAll('.reveal').forEach(node => observer.observe(node));
  }
})();
