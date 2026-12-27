/* Xiuhua: share a single URL rule across menu, cart, detail and checkout. */
(function (window) {
  'use strict';
  function safeFile(value) {
    try {
      var file = decodeURIComponent(String(value).split(/[?#]/)[0]);
      if (!file || file === '.' || file === '..' || /[\\/\x00-\x1f]/.test(file)) return null;
      return file;
    } catch (e) { return null; }
  }
  function resolve(raw, appRoot) {
    if (raw == null) return '';
    var value = String(raw).split(',')[0].trim();
    if (!value || value === 'undefined' || value === 'null') return '';
    var upload = value.match(/(?:^|\/)upload\/([^/?#]+)/i);
    if (upload) {
      var file = safeFile(upload[1]);
      if (file) return new URL('upload/' + encodeURIComponent(file), appRoot).href;
    }
    if (/^[^/\\?#]+\.(?:jpe?g|png|webp|gif)$/i.test(value)) {
      return new URL('upload/' + encodeURIComponent(value), appRoot).href;
    }
    try {
      var url = new URL(value, window.location.href);
      if (url.protocol === 'http:' || url.protocol === 'https:') return url.href;
    } catch (e) { /* invalid legacy data */ }
    return '';
  }
  function fallback(appRoot) { return new URL('front/assets/site-images/feature.jpg', appRoot).href; }
  function saveUrl(raw, appRoot) {
    var url = resolve(raw, appRoot);
    if (!url) return '';
    try {
      var parsed = new URL(url);
      // Keep context path; the server may not be deployed at '/'.
      return parsed.origin === window.location.origin ? parsed.pathname + parsed.search : url;
    } catch (e) { return ''; }
  }
  // Only signal a dish ID. Each menu reads the public photo reference from its own server.
  function dishChanges(appRoot) {
    if (!window.BroadcastChannel) return null;
    try { return new BroadcastChannel('xiuhua-dish-photo:' + appRoot.pathname); }
    catch { return null; }
  }
  function notifyDish(appRoot, id) {
    const channel = dishChanges(appRoot);
    if (!channel) return;
    channel.postMessage(String(id));
    channel.close();
  }
  window.XiuhuaImages = {resolve:resolve, fallback:fallback, saveUrl:saveUrl, dishChanges, notifyDish};
})(window);
