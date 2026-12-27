// Send the revision shown here, never a remembered acceptance from another session.
(function () {
  'use strict';
  const version = '2026-12-27.1';
  const url = (section, language) => '../../legal/index.html?lang=' + language + '#' + section;
  const terms = document.getElementById('account-terms');
  if (terms) {
    terms.checked = false;
    for (const link of terms.closest('.xh-accept').querySelectorAll('[data-document]')) {
      link.href = url(link.dataset.document, XHLocale.lang);
    }
    window.addEventListener('pageshow', event => { if (event.persisted) terms.checked = false; });
  }
  window.XHAgreements = Object.freeze({
    version, url,
    account() {
      if (!terms || !terms.checked) {
        if (terms) terms.focus();
        throw new Error(XHLocale.t('请先阅读并接受账户使用条款','Примите условия пользовательского соглашения'));
      }
      return {termsVersion:version, legalLanguage:XHLocale.lang};
    }
  });
})();
