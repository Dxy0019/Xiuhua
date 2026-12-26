(function () {
  'use strict';
  function normalize(value) {
    var phone = String(value || '').trim();
    if (phone.length > 24 || !/^(?:\+7|[78])[0-9 ()-]*$/.test(phone)) return '';
    var digits = phone.replace(/\D/g, '');
    return digits.length === 11 ? '+7' + digits.slice(1) : '';
  }
  window.XiuhuaPhone = {normalize:normalize, valid:function (value) { return !!normalize(value); }};
})();
