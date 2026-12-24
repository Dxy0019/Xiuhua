/* XIUHUA V6: customer sign-in / registration / authenticated password change. */
(function () {
  'use strict';
  var body = document.body;
  var mode = body.getAttribute('data-auth-mode');
  var form = document.getElementById('authForm');
  var message = document.getElementById('authMessage');
  var submit = document.getElementById('authSubmit');
  var appRoot = new URL('../../../', window.location.href);
  var home = new URL('front/index.jsp', appRoot).href;
  var loginPage = new URL('front/pages/login/login.jsp', appRoot).href;

  function show(text, good) {
    message.textContent = text || '';
    message.classList.toggle('ok', !!good);
    if (text) message.setAttribute('role', good ? 'status' : 'alert');
  }
  function busy(value) {
    submit.disabled = value;
    submit.setAttribute('aria-busy', String(value));
    submit.querySelector('.btn-text').textContent = value ? XHLocale.t('请稍候','Подождите…') : submit.getAttribute('data-label');
  }
  function clearSession() {
    ['Token', 'role', 'userTable', 'sessionTable', 'adminName', 'userid'].forEach(function (k) { localStorage.removeItem(k); });
  }
  async function request(path, method, payload, token) {
    var headers = {'Accept':'application/json'};
    if (token) headers.Token = token;
    var bodyData;
    if (method === 'POST' && path.endsWith('/login')) {
      headers['Content-Type'] = 'application/x-www-form-urlencoded;charset=UTF-8';
      bodyData = new URLSearchParams(payload).toString();
    } else if (method === 'POST') {
      headers['Content-Type'] = 'application/json;charset=UTF-8';
      bodyData = JSON.stringify(payload);
    }
    var response = await fetch(new URL(path, appRoot), {method:method,headers:headers,body:bodyData,cache:'no-store'});
    if (!response.ok) throw new Error(XHLocale.t('服务器暂时不可用 (','Сервер недоступен (') + response.status + ')');
    var result = await response.json();
    if (result.code !== 0) throw new Error(result.msg || XHLocale.t('操作失败','Ошибка'));
    return result;
  }
  function input(name) { return form.elements.namedItem(name).value.trim(); }
  function password(name) { return form.elements.namedItem(name).value; }
  function validate() {
    if (mode === 'login') {
      if (!input('username') || !password('password')) return XHLocale.t('请填写账号和密码','Введите логин и пароль');
    } else if (mode === 'register') {
      var account = input('gerenzhanghao');
      if (!/^[\p{L}\p{N}_.@-]{3,32}$/u.test(account)) return XHLocale.t('账号应为3–32位字母、数字或 . _ @ -','Проверьте логин');
      if (input('xingming').length < 2 || input('xingming').length > 60) return XHLocale.t('请填写2–60个字符的姓名','Укажите имя');
      var phone = input('shoujihaoma');
      if (!/^[+0-9()\s-]{7,22}$/.test(phone) || phone.replace(/\D/g,'').length < 7) return XHLocale.t('请输入有效的手机号','Проверьте телефон');
      if (password('mima').length < 8 || password('mima').length > 72) return XHLocale.t('密码长度应为8–72位','Пароль: 8–72 символа');
      if (password('mima') !== password('confirmPassword')) return XHLocale.t('两次输入的密码不一致','Пароли не совпадают');
    } else if (mode === 'password') {
      if (!password('currentPassword')) return XHLocale.t('请输入原密码','Укажите текущий пароль');
      if (password('newPassword').length < 8 || password('newPassword').length > 72) return XHLocale.t('新密码需要8–72个字符','Новый пароль: 8–72 символа');
      if (password('newPassword') !== password('confirmPassword')) return XHLocale.t('两次输入的密码不一致','Пароли не совпадают');
    }
    return '';
  }
  document.querySelectorAll('[data-toggle-password]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var field = document.getElementById(btn.getAttribute('data-toggle-password'));
      var visible = field.type === 'password';
      field.type = visible ? 'text' : 'password';
      btn.textContent = visible ? XHLocale.t('隐藏','Скрыть') : XHLocale.t('显示','Показать');
      btn.setAttribute('aria-pressed', String(visible));
    });
  });
  if (mode === 'login') {
    var recent = sessionStorage.getItem('xiuhuaJustRegistered');
    if (recent) {
      form.elements.namedItem('username').value = recent;
      show(XHLocale.t('注册成功，请登录','Регистрация завершена. Войдите.'), true);
      sessionStorage.removeItem('xiuhuaJustRegistered');
    }
  }
  if (mode === 'password' && (!localStorage.getItem('Token') || localStorage.getItem('userTable') !== 'yonghu')) {
    window.location.replace(loginPage);
    return;
  }
  form.addEventListener('submit', async function (event) {
    event.preventDefault();
    var error = validate();
    if (error) { show(error, false); return; }
    show('', false);
    busy(true);
    try {
      if (mode === 'login') {
        var account = input('username');
        var result = await request('yonghu/login', 'POST', {username:account,password:password('password')});
        var token = result.token;
        if (!token) throw new Error(XHLocale.t('登录响应缺少凭证','Нет токена'));
        // Clear any stale admin/customer identity before writing the new one.
        clearSession();
        localStorage.setItem('Token', token);
        localStorage.setItem('role', '用户');
        localStorage.setItem('userTable', 'yonghu');
        localStorage.setItem('sessionTable', 'yonghu');
        localStorage.setItem('adminName', account);
        try {
          var session = await request('yonghu/session', 'GET', null, token);
          if (!session.data || !session.data.id) throw new Error(XHLocale.t('未找到用户资料','Профиль не найден'));
          localStorage.setItem('userid', String(session.data.id));
        } catch (e) { clearSession(); throw e; }
        show(XHLocale.t('欢迎回来！正在进入餐厅…','Добро пожаловать!'), true);
        window.location.assign(home);
      } else if (mode === 'register') {
        var data = {gerenzhanghao:input('gerenzhanghao'),xingming:input('xingming'),shoujihaoma:input('shoujihaoma'),mima:password('mima')};
        await request('yonghu/register', 'POST', data);
        sessionStorage.setItem('xiuhuaJustRegistered', data.gerenzhanghao);
        window.location.assign(loginPage);
      } else if (mode === 'password') {
        await request('yonghu/changePassword', 'POST', {currentPassword:password('currentPassword'),newPassword:password('newPassword')}, localStorage.getItem('Token'));
        clearSession();
        show(XHLocale.t('密码修改成功，请重新登录','Пароль изменён. Войдите снова.'), true);
        window.setTimeout(function () { window.location.assign(loginPage); }, 1000);
      }
    } catch (e) {
      show(XHLocale.message(e.message) || XHLocale.t('网络错误，请稍后再试','Ошибка сети'), false);
    } finally { busy(false); }
  });
})();
