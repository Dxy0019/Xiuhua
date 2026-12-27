<%@ page language="java" contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<% if (com.utils.TestPhoneOtp.enabled() && com.utils.TestPhoneOtp.localHost(request.getServerName())) { response.sendRedirect(request.getContextPath()+"/front/pages/login/phone-test.jsp"); return; } %>
<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#f6f3ed">
  <script src="../../assets/customer-session.js?v=24"></script>
  <%@ include file="/WEB-INF/storefront/privacy-head.jspf" %>
  <script src="../../assets/locale.js?v=25"></script><title>Регистрация</title><script>document.title=XHLocale.t('注册','Регистрация')</script>
  <link rel="icon" type="image/png" href="../../assets/favicon.png">
  <link rel="stylesheet" href="../../assets/auth.css?v=26">
  <script src="../../assets/phone.js?v=1" defer></script>
  <link rel="stylesheet" href="../../assets/agreements.css?v=1">
  <script src="../../assets/agreements.js?v=1" defer></script>
  <script src="../../assets/auth.js?v=25" defer></script>

<style>
html[data-localizing] body{visibility:hidden}
button[data-switch-language]{font:500 14px/1.3 "Xiuhua Cyrillic",Arial,sans-serif;cursor:pointer;background:transparent;color:#953537;border:0;padding:7px;white-space:nowrap;letter-spacing:0}
button[data-switch-language]:hover{text-decoration:underline}
@media(max-width:600px){button[data-switch-language]{font-size:12px;padding:4px}}
</style>
<script>document.documentElement.setAttribute('data-localizing','');window.addEventListener('DOMContentLoaded',()=>document.documentElement.removeAttribute('data-localizing'))</script>
</head>
<body data-static-copy data-auth-mode="register">
  <div class="auth-shell">
    <section class="auth-left" aria-labelledby="authTitle">
      <header class="auth-top">
        <a class="auth-brand" href="../../index.jsp" aria-label="秀华餐厅首页">
          <img class="auth-logo" src="../../assets/site-images/logo.png" alt="秀华餐厅" width="49" height="49">
          <span class="auth-brand-words"><strong>秀华餐厅</strong><small>XIUHUA RESTAURANT</small></span>
        </a>
        <button type="button" data-switch-language></button><a class="auth-back" href="../../index.jsp">← 返回首页 / На главную</a>
      </header>
      <main class="auth-main">
        <p class="auth-kicker">加入我们 / Присоединяйтесь</p>
        <h1 class="auth-title" id="authTitle">从这一餐开始。</h1>
        <p class="auth-subtitle">创建账号，让每一次点餐都更方便。 / Создайте аккаунт, чтобы заказывать было удобнее.</p>
        <nav class="auth-tabs" aria-label="登录或注册">
          <a class="auth-tab" href="../login/login.jsp">登录 / Вход</a>
          <a class="auth-tab active" href="./register.jsp" aria-current="page">注册 / Регистрация</a>
        </nav>
        <form method="post" id="authForm" class="auth-form" autocomplete="on" novalidate>
          <div class="auth-field"><label for="gerenzhanghao">账号 / Логин</label><input class="auth-input" id="gerenzhanghao" name="gerenzhanghao" type="text" placeholder="3–32位字母或数字 / Логин" autocomplete="username" maxlength="32" required></div>
          <div class="auth-field"><label for="xingming">姓名 / Имя</label><input class="auth-input" id="xingming" name="xingming" type="text" placeholder="如何称呼您？ / Ваше имя" autocomplete="name" maxlength="60" required></div>
          <div class="auth-field"><label for="shoujihaoma">手机号码 / Телефон</label><input class="auth-input" id="shoujihaoma" name="shoujihaoma" type="tel" placeholder="+7 999 123 45 67" autocomplete="tel" maxlength="24" required></div>
          <div class="auth-field"><label for="mima">设置密码 / Пароль</label><div class="auth-input-wrap"><input class="auth-input has-toggle" id="mima" name="mima" type="password" placeholder="至少8位" autocomplete="new-password" minlength="8" maxlength="72" required><button class="auth-toggle" type="button" data-toggle-password="mima" aria-pressed="false">显示 / Показать</button></div></div>
          <div class="auth-field"><label for="confirmPassword">确认密码 / Повторите пароль</label><div class="auth-input-wrap"><input class="auth-input has-toggle" id="confirmPassword" name="confirmPassword" type="password" placeholder="再次输入密码" autocomplete="new-password" minlength="8" maxlength="72" required><button class="auth-toggle" type="button" data-toggle-password="confirmPassword" aria-pressed="false">显示 / Показать</button></div></div>
          <%@ include file="/WEB-INF/account-terms.jspf" %>
          <p id="authMessage" class="auth-message" aria-live="polite"></p>
          <button id="authSubmit" class="auth-submit" type="submit" data-label="创建账号 / Создать аккаунт"><span class="btn-text">创建账号 / Создать аккаунт</span><span class="arrow" aria-hidden="true">↗</span></button>
          <p class="auth-note">我们不会要求您填写身份证号码。手机号目前仅用于联系，不代表短信验证。 / Паспорт не требуется. Подтверждение номера по SMS пока не подключено.</p>
        </form>
      </main>
      <div class="xh-policy-links" data-xh-policy-links></div>
      <footer class="auth-footer"><span>© XIUHUA RESTAURANT</span><span>用心烹饪 / Готовим с душой</span></footer>
    </section>
    <aside class="auth-art" aria-label="秀华餐厅">
      <div class="art-top"><span>XIUHUA / 02</span><span>圣彼得堡 / Санкт-Петербург</span></div>
      <div class="art-copy"><span class="eyebrow">欢迎光临 / Добро пожаловать</span><h2>好味道，从此刻开始。 / Тёплые встречи начинаются здесь.</h2><div class="art-mark"></div></div>
    </aside>
  </div>
<script src="../../assets/static-copy.js?v=26"></script>
</body>
</html>
