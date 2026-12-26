'use strict';
{
  const languageMenu = document.getElementById('siteLanguage');
  const summary = languageMenu.querySelector('summary');
  for (const option of languageMenu.querySelectorAll('[data-language]')) {
    option.setAttribute('aria-current', String(option.dataset.language === XHLocale.lang));
    option.addEventListener('click', () => {
      if (option.dataset.language === XHLocale.lang) {
        languageMenu.open = false;
        summary.focus();
        return;
      }
      XHLocale.save(option.dataset.language);
      location.reload();
    });
  }
  document.addEventListener('click', event => {
    if (!languageMenu.contains(event.target)) languageMenu.open = false;
  });
  languageMenu.addEventListener('keydown', event => {
    if (event.key === 'Escape' && languageMenu.open) {
      languageMenu.open = false;
      summary.focus();
    }
  });
}

(() => {
  const header = document.querySelector('#siteHeader');
  const phones = header.querySelector('.mobile-phones');
  const nav = header.querySelector('#mainNav');
  const toggle = header.querySelector('.mobile-menu-toggle');
  const closeNav = () => {
    nav.classList.remove('open');
    toggle.setAttribute('aria-expanded', 'false');
  };
  toggle.addEventListener('click', () => {
    toggle.setAttribute('aria-expanded', String(nav.classList.toggle('open')));
  });
  nav.querySelectorAll('a').forEach(link => link.addEventListener('click', closeNav));
document.addEventListener('click', event => {
    if (!phones.contains(event.target) || event.target.closest('.phone-list a')) {
      phones.open = false;
    }
    if (!nav.contains(event.target) && !toggle.contains(event.target)) {
      closeNav();
    }
  });

  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    if (phones.open) {
      phones.open = false;
      phones.querySelector('summary').focus();
    } else if (nav.classList.contains('open')) {
      closeNav();
      toggle.focus();
    }
  });
})();

(() => {
  const account = document.querySelector('#siteHeader .nav-account');
  const loyaltyLinks = document.querySelectorAll('[data-loyalty-link]');
  const mobileProfile = document.getElementById('mobileProfile');
  const loginUrl = account.getAttribute('href');

  const dropdown = document.querySelector('.account-dropdown');
  document.getElementById('headerAccountLogout').addEventListener('click', async () => {
    const token = localStorage.getItem('Token');
    try {
      if (token) await fetch(new URL('yonghu/logout', root), {method:'POST', headers:{Token:token}});
    } finally {
      ['Token','role','sessionTable','adminName','userid','userTable'].forEach(key => localStorage.removeItem(key));
      location.assign('./index.jsp');
    }
  });
  const loginLabel = account.getAttribute('aria-label');
  const root = new URL('../', location.href);
  const icon = account.querySelector('svg');
  const initial = account.querySelector('.account-initial');
  const avatar = account.querySelector('img');

  async function updateLoyalty(token) {
    let balance = '—';
    let label = XHLocale.t('暂时无法读取积分','Бонусы временно недоступны');
    try {
      const response = await fetch(new URL('loyalty/summary', root), {
        headers:{Token:token}, cache:'no-store', redirect:'error'
      });
      if (response.ok) {
        const {code,data} = await response.json();
        if (code === 0 && data && data.enabled === true && Number.isSafeInteger(data.points)) {
          balance = data.points;
          label = XHLocale.t('会员积分','Программа лояльности')+' · '+balance;
        } else if (code === 0 && data && data.enabled === false) {
          balance = 0;
          label = XHLocale.t('积分规则预览','Предварительные условия программы лояльности');
        }
      }
    } catch { /* The account menu remains available if the balance cannot be read. */ }
    if (token !== localStorage.getItem('Token')) return;
    loyaltyLinks.forEach(link => {
      link.textContent = 'Б '+balance;
      link.title = label;
      link.setAttribute('aria-label', label);
      link.hidden = false;
    });
  }

  async function updateAccount() {
    loyaltyLinks.forEach(link => link.hidden = true);
    dropdown.hidden = true;
    account.href = loginUrl;
    mobileProfile.href = loginUrl;
    account.setAttribute('aria-label', loginLabel);
    icon.hidden = false;
    initial.hidden = true;
    avatar.hidden = true;
    avatar.removeAttribute('src');

    const token = localStorage.getItem('Token');
    if (!token || localStorage.getItem('sessionTable') !== 'yonghu') return;
    try {
      const response = await fetch(new URL('yonghu/session', root), {
        headers: {Token: token}, cache: 'no-store'
      });
      if (!response.ok) return;
      const result = await response.json();
      if (result.code !== 0 || !result.data || token !== localStorage.getItem('Token')) return;
      const customer = result.data;
      updateLoyalty(token);
      dropdown.hidden = false;
      dropdown.querySelector('.account-dropdown-phone').textContent = customer.shoujihaoma || '';
      account.href = './pages/account/hub.jsp?view=profile';
      mobileProfile.href = account.href;
      account.setAttribute('aria-label', XHLocale.t('个人中心','Личный кабинет'));

      const photo = String(customer.xiangpian || '').split(',')[0].trim();
      if (!photo) return;
      const imageUrl = new URL(photo.replace(/^\/+/, ''), root);
      if (imageUrl.origin !== root.origin || !imageUrl.pathname.startsWith(root.pathname)) return;
      avatar.onload = () => {
        avatar.hidden = false;
        icon.hidden = true;
        initial.hidden = true;
      };
      if (/^file\/avatar\/[a-f0-9]{32}$/.test(photo)) {
        const image = await fetch(imageUrl, {headers: {Token: token}, redirect: 'error'});
        if (!image.ok) return;
        const preview = URL.createObjectURL(await image.blob());
        avatar.addEventListener('load', () => URL.revokeObjectURL(preview), {once:true});
        avatar.src = preview;
      } else {
        avatar.src = imageUrl.href;
      }
    } catch (error) {
      // Keep the login link when the existing session cannot be verified.
    }
  }

  window.addEventListener('pageshow', updateAccount);
})();

{
  const mobile = matchMedia('(max-width:760px)');
  const menuTools = document.querySelector('.mobile-menu-tools');
  const controls = ['.header-account','.mobile-phones'].map(selector => {
    const element = document.querySelector(selector);
    const anchor = document.createComment('Desktop header position');
    element.before(anchor);
    return {element,anchor};
  });
  const placeControls = () => {
    for (const {element,anchor} of controls) {
      if (mobile.matches) menuTools.append(element);
      else anchor.after(element);
    }
  };
  mobile.addEventListener('change',placeControls);
  placeControls();

  const desktopFavorites = document.getElementById('headerFavorites');
  const favorites = document.getElementById('mobileFavorites');
  const sections = document.querySelectorAll('[data-dock-section]');
  const updateDock = () => {
    const showingFavorites = desktopFavorites.getAttribute('aria-pressed') === 'true';
    favorites.setAttribute('aria-pressed',String(showingFavorites));
    const section = location.hash ? location.hash.slice(1) : 'top';
    for (const link of sections) {
      link.setAttribute('aria-current',String(!showingFavorites && section === link.dataset.dockSection));
    }
  };
  favorites.addEventListener('click',() => desktopFavorites.click());
  for (const link of sections) link.addEventListener('click',() => {
    if (desktopFavorites.getAttribute('aria-pressed') === 'true') desktopFavorites.click();
  });
  new MutationObserver(updateDock).observe(desktopFavorites,{attributes:true,attributeFilter:['aria-pressed']});
  window.addEventListener('hashchange',updateDock);
  updateDock();
}

document.getElementById('year').textContent = new Date().getFullYear();
