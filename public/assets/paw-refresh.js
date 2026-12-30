(() => {
  'use strict';
  const mobile = matchMedia('(max-width: 760px) and (prefers-reduced-motion: no-preference)');
  const root = document.documentElement;
  const stage = document.createElement('div');
  stage.className = 'paw-stage';
  stage.setAttribute('aria-hidden', 'true');
  const canvas = stage.appendChild(document.createElement('canvas'));
  const scale = Math.min(3, window.devicePixelRatio || 1);
  canvas.width = 240 * scale;
  canvas.height = 108 * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx || !navigator.maxTouchPoints || !CSS.supports('translate', '0 1px')) return;
  ctx.scale(scale, scale);

  // Blender poses 1, 3, …, 55 in seven columns of 112 × 224 transparent pixels.
  const sheet = new Image();
  const url = new URL('paw-frames.webp?v=1', document.currentScript.src);
  const threshold = 52;
  let start, distance = 0, animation = 0;
  function ease(t) {
    t = Math.max(0, Math.min(1, t));
    return t * t * (3 - 2 * t);
  }
  function folds(x, y, tension, lift) {
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = tension;
    for (const side of [-1, 1]) {
      for (const [run, drop, width] of [[95,24,5],[74,47,7],[43,55,5],[19,49,3]]) {
        const dx = side * run * (.46 + .54 * lift);
        const dy = drop * (.3 + .7 * lift);
        const length = Math.hypot(dx, dy);
        ctx.save();
        ctx.rotate(Math.atan2(dy, dx));
        ctx.scale(length / 2, width);
        const shade = ctx.createRadialGradient(.75, 0, 0, 1, 0, 1);
        shade.addColorStop(0, '#624d3e50');
        shade.addColorStop(.5, '#795f462a');
        shade.addColorStop(1, '#795f4600');
        ctx.fillStyle = shade;
        ctx.fillRect(0, -1, 2, 2);
        ctx.restore();
      }
    }
    ctx.restore();
  }
  function draw(offset, tip, angle, pose, tension = 0, lift = 0) {
    document.body.style.setProperty('--pull', offset + 'px');
    ctx.clearRect(0, 0, 240, 108);
    const x = 120 + Math.sin(angle) * tip;
    if (tension) folds(x, Math.max(-6, tip - 3), tension, lift);
    if (tip <= -3) return;
    ctx.save();
    ctx.translate(x, tip);
    ctx.rotate(-angle);
    ctx.shadowColor = 'rgba(63, 34, 17, .27)';
    ctx.shadowBlur = (5 - tension * 2) * scale;
    ctx.shadowOffsetY = 3 * scale;
    const i = Math.round(pose);
    ctx.drawImage(sheet, (i % 7) * 112, Math.floor(i / 7) * 224, 112, 224,
      -28, -106 + 3 * tension, 56, 112);
    ctx.restore();
  }
  function reset() {
    cancelAnimationFrame(animation);
    animation = distance = 0;
    start = null;
    stage.remove();
    document.body.classList.remove('paw-pulling');
    document.body.style.removeProperty('--pull');
  }
  function blocked() {
    return window.scrollY > 0 || window.visualViewport?.scale > 1 ||
      window.XiuhuaShowcase?.cart?.busy ||
      document.querySelector('dialog[open], #mainNav.open, #siteHeader details[open]');
  }
  const swing = d => -.21 * Math.sin(d / 14);
  function begin(event) {
    if (event.touches.length !== 1) return reset();
    if (animation || blocked() || event.target.closest('input, textarea, select, [contenteditable], .mobile-dock, dialog')) return;
    start = event.touches[0];
  }
  function move(event) {
    if (!start) return;
    if (!event.cancelable || event.touches.length !== 1 || blocked()) return reset();
    const touch = event.touches[0];
    const y = touch.clientY - start.clientY;
    if (!stage.isConnected) {
      // Yield horizontal intent to the gallery and upward intent to normal scrolling.
      if (y <= Math.abs(touch.clientX - start.clientX)) return reset();
      document.body.classList.add('paw-pulling');
      document.body.append(stage);
    }
    event.preventDefault();
    const d = Math.max(0, y * .67);
    distance = d < 56 ? d : 72 - 16 * Math.exp((56 - d) / 16);
    draw(distance, distance - 5, swing(distance), distance / 7);
  }
  function end() {
    if (!start) return;
    start = null;
    if (!distance || blocked()) return reset();
    const refresh = distance >= threshold;
    const time = performance.now();
    function frame(now) {
      if (blocked()) return reset();
      const t = Math.min(1, (now - time) / (refresh ? 810 : 210));
      if (!refresh) {
        const d = distance * (1 - ease(t));
        draw(d, d - 5, swing(d), d / 7);
      } else {
        const turn = ease(t / .49);
        const lift = ease((t - .49) / .34);
        const grip = ease((t - .38) / .14) * (1 - ease((t - .68) / .21));
        // Let the toes close first. The sheet trails the paw, then settles.
        const page = distance * (1 - ease((t - .55) / .34)) + 2 * Math.sin(Math.PI * ease((t - .89) / .11));
        const tip = distance - 5 + 4 * turn - (distance + 10) * lift;
        const pose = distance / 7 * (1 - turn) + 22 * turn + 5 * lift;
        draw(page, tip, swing(distance) * (1 - turn) - .08 * Math.sin(Math.PI * turn), pose, grip, lift);
      }
      if (t < 1) animation = requestAnimationFrame(frame);
      else {
        reset();
        if (refresh) location.reload();
      }
    }
    animation = requestAnimationFrame(frame);
  }
  function configure() {
    reset();
    const active = mobile.matches && sheet.naturalWidth === 784 && sheet.naturalHeight === 896;
    root.classList.toggle('paw-ready', active);
    for (const [name, handler] of Object.entries({touchstart:begin, touchmove:move, touchend:end, touchcancel:reset})) {
      if (active) document.addEventListener(name, handler, {passive:name !== 'touchmove'});
      else document.removeEventListener(name, handler);
    }
    if (mobile.matches && !sheet.src) sheet.src = url.href;
  }
  sheet.onload = configure;
  mobile.addEventListener('change', configure);
  window.addEventListener('pagehide', reset);
  configure();
})();
