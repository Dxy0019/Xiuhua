// Keep guest favorites and language preferences across customer sessions.
(function () {
  'use strict';
  const identity = ['Token','role','userTable','sessionTable','adminName','userid','orderGoods'];

  function clear(expectedToken) {
    // A second tab may have signed in while the logout request was pending.
    if (expectedToken !== undefined && expectedToken !== localStorage.getItem('Token')) return;
    const id = localStorage.getItem('userid');
    identity.forEach(key => localStorage.removeItem(key));
    sessionStorage.removeItem('xiuhuaJustRegistered');
    if (!id) return;
    sessionStorage.removeItem('xh-last-order-' + id);
    for (let i = sessionStorage.length - 1; i >= 0; i--) {
      const key = sessionStorage.key(i);
      if (key.startsWith('xh-checkout-' + id + '-')) sessionStorage.removeItem(key);
    }
  }

  function signIn(token, id, account) {
    clear();
    localStorage.setItem('role', '用户');
    localStorage.setItem('userTable', 'yonghu');
    localStorage.setItem('sessionTable', 'yonghu');
    localStorage.setItem('adminName', account);
    localStorage.setItem('userid', String(id));
    localStorage.setItem('Token', token);
  }

  async function logout(root) {
    const token = localStorage.getItem('Token');
    try {
      if (token) await fetch(new URL('yonghu/logout', root), {method:'POST', headers:{Token:token}});
    } catch {
      // Local logout must also work when the server is unavailable.
    } finally {
      clear(token);
    }
  }

  window.XiuhuaCustomerSession = {clear, signIn, logout};
})();
