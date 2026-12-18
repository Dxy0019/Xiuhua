/* XIUHUA V4 — requestAnimationFrame eased scroll, motion-safe and framework-free. */
(function () {
  'use strict';
  function initV4() {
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
      if (reduceMotion) return;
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
    updateHeader();
    onScroll();
    window.addEventListener('scroll', onScroll, {passive:true});
    window.addEventListener('resize', onScroll, {passive:true});
    // Cards enter once when they come into view; CSS remains usable without JS/observer.
    if (!reduceMotion && 'IntersectionObserver' in window) {
      var cardObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            entry.target.classList.remove('is-pending');
            cardObserver.unobserve(entry.target);
          }
        });
      }, {threshold:.09,rootMargin:'0px 0px 60px 0px'});
      function watchCards() {
        list.querySelectorAll('.dish-card:not([data-v4-observed])').forEach(function (card) {
          card.setAttribute('data-v4-observed', 'true');
          card.classList.add('is-pending');
          cardObserver.observe(card);
        });
      }
      new MutationObserver(watchCards).observe(list,{childList:true});
      watchCards();
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initV4);
  else initV4();
})();
