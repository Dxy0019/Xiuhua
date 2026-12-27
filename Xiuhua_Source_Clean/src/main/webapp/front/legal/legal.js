(function () {
  'use strict';
  const requested = new URLSearchParams(location.search).get('lang');
  const locale = window.XHLocale;
  const lang = ['ru', 'zh'].includes(requested) ? requested : (locale?.lang === 'zh' ? 'zh' : 'ru');
  if (locale && locale.lang !== lang) locale.save(lang);
  document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'ru';

  document.addEventListener('DOMContentLoaded', () => {
    const documents = Array.from(document.querySelectorAll('.papers article'));
    const links = document.querySelectorAll('.contents a');
    const languages = document.querySelectorAll('.languages a');
    const select = document.getElementById('documents');
    const title = item => item.querySelector('h2 .' + lang).textContent;
    for (const item of documents) select.add(new Option(title(item), item.id));
    select.addEventListener('change', () => { location.hash = select.value; });

    function display() {
      const current = documents.find(item => '#' + item.id === location.hash) || documents[0];
      for (const item of documents) item.hidden = item !== current;
      for (const link of links) {
        if (link.hash === '#' + current.id) link.setAttribute('aria-current', 'page');
        else link.removeAttribute('aria-current');
      }
      for (const link of languages) {
        link.hash = current.id;
        if (link.hreflang.startsWith(lang)) link.setAttribute('aria-current', 'true');
      }
      select.value = current.id;
      document.title = title(current) + (lang === 'zh' ? ' · 秀华餐厅' : ' · Сюхуа');
    }

    display();
    document.documentElement.classList.add('reader');
    window.addEventListener('hashchange', () => {
      if (location.hash === '#main') return;
      display();
      document.querySelector('.papers article:not([hidden]) h2').focus({preventScroll: true});
      window.scrollTo(0, 0);
    });
  });
})();
