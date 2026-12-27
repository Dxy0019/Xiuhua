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
  <script src="../../assets/locale.js?v=25"></script><title>Вход</title><script>document.title=XHLocale.t('登录','Вход')</script>
  <link rel="icon" type="image/png" href="../../assets/favicon.png">
  <link rel="stylesheet" href="../../assets/auth.css?v=26">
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
<body data-static-copy data-auth-mode="login">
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
        <p class="auth-kicker">欢迎回来 / С возвращением</p>
        <h1 class="auth-title" id="authTitle">欢迎回来。</h1>
        <p class="auth-subtitle">登录账号，继续探索秀华的好味道。 / Войдите, чтобы продолжить заказ любимых блюд.</p>
        <nav class="auth-tabs" aria-label="登录或注册">
          <a class="auth-tab active" href="./login.jsp" aria-current="page">登录 / Вход</a>
          <a class="auth-tab" href="../yonghu/register.jsp">注册 / Регистрация</a>
        </nav>
        <form method="post" id="authForm" class="auth-form" autocomplete="on" novalidate>
          <div class="auth-field">
            <label for="username">账号 / Логин</label>
            <div class="auth-input-wrap"><input class="auth-input" id="username" name="username" type="text" placeholder="请输入账号 / Ваш логин" autocomplete="username" maxlength="32" required></div>
          </div>
          <div class="auth-field">
            <label for="password">密码 / Пароль</label>
            <div class="auth-input-wrap"><input class="auth-input has-toggle" id="password" name="password" type="password" placeholder="请输入密码 / Ваш пароль" autocomplete="current-password" required><button class="auth-toggle" type="button" data-toggle-password="password" aria-pressed="false">显示 / Показать</button></div>
          </div>
          <%@ include file="/WEB-INF/account-terms.jspf" %>
          <p id="authMessage" class="auth-message" aria-live="polite"></p>
          <button id="authSubmit" class="auth-submit" type="submit" data-label="登录 / Войти"><span class="btn-text">登录 / Войти</span><span class="arrow" aria-hidden="true">↗</span></button>
          <div class="auth-links"><span>还没有账号？ / Нет аккаунта?</span><a href="../yonghu/register.jsp">立即注册 / Создать аккаунт →</a></div>
          <p class="auth-note">忘记密码？请联系餐厅工作人员协助处理。 / Забыли пароль? Обратитесь к сотрудникам ресторана.</p>
        </form>
      </main>
      <div class="xh-policy-links" data-xh-policy-links></div>
      <footer class="auth-footer"><span>© XIUHUA RESTAURANT</span><span>一桌好味，一段好时光。 / Вкус, который объединяет.</span></footer>
    </section>
    <aside class="auth-art" aria-label="秀华餐厅">
      <div class="art-top"><span>XIUHUA / 01</span><span>圣彼得堡 / Санкт-Петербург</span></div>
      <div class="art-copy"><span class="eyebrow">美味时光 / Вкусные моменты</span><h2>每一次相聚，都值得回味。 / Место, куда хочется возвращаться.</h2><div class="art-mark"></div></div>
    </aside>
  </div>
<script src="../../assets/static-copy.js?v=26"></script>
</body>
</html>
