/* Xiuhua V7: one POST per submit, no fake captcha and no plaintext URL parameters. */
(function () {
  'use strict';
  var form = document.getElementById('adminLoginForm');
  if (!form) return;
  var error = document.getElementById('loginError');
  var submit = document.getElementById('adminLoginSubmit');
  var password = document.getElementById('adminPassword');
  var context = window.XIUHUA_CONTEXT || '/jspmh50w9/';
  document.getElementById('passwordToggle').addEventListener('click', function () {
    var showing = password.type === 'password';
    password.type = showing ? 'text' : 'password';
    this.textContent = showing ? '隐藏' : '显示';
    this.setAttribute('aria-pressed', String(showing));
    this.setAttribute('aria-label', showing ? '隐藏密码' : '显示密码');
  });
  form.addEventListener('submit', async function (event) {
    event.preventDefault();
    if (submit.disabled) return;
    error.textContent = '';
    var username = document.getElementById('adminUsername').value.trim();
    var role = form.querySelector('input[name="loginRole"]:checked').value;
    if (!username || !password.value) { error.textContent = '请输入账号和密码 / Введите логин и пароль'; return; }
    submit.disabled = true;
    submit.firstElementChild.textContent = '正在验证 / Подождите…';
    try {
      var body = new URLSearchParams({username:username,password:password.value});
      var response = await fetch(context + role + '/login', {
        method:'POST',headers:{'Accept':'application/json','Content-Type':'application/x-www-form-urlencoded;charset=UTF-8'},body:body.toString(),cache:'no-store'
      });
      if (!response.ok) throw new Error('服务器暂时不可用 / Сервер недоступен (' + response.status + ')');
      var data = await response.json();
      if (data.code !== 0 || !data.token) throw new Error(data.msg || '登录失败 / Ошибка входа');
      // The old homepage could revive a stale token from localStorage. Remove it first.
      if (!(localStorage.getItem('userTable') === 'yonghu' && (localStorage.getItem('Token') || '').indexOf('otp-test-') === 0)) {
        ['Token','role','userTable','sessionTable','adminName','userid'].forEach(function (key) { localStorage.removeItem(key); });
      }
      sessionStorage.removeItem('token');
      sessionStorage.setItem('token', data.token);
      sessionStorage.setItem('accountTableName', role);
      sessionStorage.setItem('username', username);
      sessionStorage.setItem('role', role === 'users' ? '管理员' : '用户');
      window.location.assign(context + 'index.jsp');
    } catch (ex) {
      error.textContent = ex.message || '网络错误，请稍后重试 / Ошибка сети';
      submit.disabled = false;
      submit.firstElementChild.textContent = '进入管理系统 / Войти';
    }
  });
})();
