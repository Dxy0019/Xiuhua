<%@ page language="java" contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="theme-color" content="#f7f6f3">
  <script src="../front/assets/customer-session.js?v=24"></script>
  <script src="../front/assets/locale.js?v=24"></script><title>Вход в панель управления</title><script>document.title=XHLocale.t('管理系统登录','Вход в панель управления')</script>
  <link rel="icon" href="${pageContext.request.contextPath}/front/assets/favicon.png">
  <link rel="stylesheet" href="${pageContext.request.contextPath}/resources/css/xiuhua-admin-login.css?v=21-7">

<style>
html[data-localizing] body{visibility:hidden}
button[data-switch-language]{font:500 14px/1.3 "Xiuhua Cyrillic",Arial,sans-serif;cursor:pointer;background:transparent;color:#953537;border:0;padding:7px;white-space:nowrap;letter-spacing:0}
button[data-switch-language]:hover{text-decoration:underline}
@media(max-width:600px){button[data-switch-language]{font-size:12px;padding:4px}}
</style>
<script>document.documentElement.setAttribute('data-localizing','');window.addEventListener('DOMContentLoaded',()=>document.documentElement.removeAttribute('data-localizing'))</script>
</head>
<body data-static-copy>
  <div class="login-layout">
    <main class="login-panel" aria-labelledby="loginTitle">
      <header class="login-header"><a class="login-brand" href="${pageContext.request.contextPath}/front/index.jsp"><img src="${pageContext.request.contextPath}/front/assets/site-images/logo.png" width="46" height="46" alt="秀华餐厅 Logo"><span><strong>秀华餐厅</strong></span></a><button type="button" data-switch-language></button><a class="login-home" href="${pageContext.request.contextPath}/front/index.jsp">返回餐厅网站 ↗</a></header>
      <div class="login-main"><p class="login-eyebrow">餐厅管理 / Управление рестораном</p><h1 id="loginTitle">欢迎回来。</h1><p class="login-desc">登录秀华餐厅管理系统 / Вход в систему управления рестораном</p>
        <form id="adminLoginForm" novalidate>
          <label class="field" for="adminUsername"><span>账号 / Логин</span><input id="adminUsername" name="username" type="text" autocomplete="username" placeholder="请输入账号 / Ваш логин" maxlength="100" required></label>
          <label class="field" for="adminPassword"><span>密码 / Пароль</span><span class="password-wrap"><input id="adminPassword" name="password" type="password" autocomplete="current-password" placeholder="请输入密码 / Ваш пароль" required><button id="passwordToggle" type="button" aria-label="显示密码" aria-pressed="false">显示</button></span></label>
          <p id="loginError" class="login-error" role="alert" aria-live="polite"></p>
          <button class="login-submit" id="adminLoginSubmit" type="submit"><span>进入管理系统 / Войти</span><span aria-hidden="true">↗</span></button>
        </form>
      </div>
      <footer class="login-footer"><span>© XIUHUA RESTAURANT</span><span>圣彼得堡 / Санкт-Петербург</span></footer>
    </main>
  </div>
  <script>window.XIUHUA_CONTEXT = '${pageContext.request.contextPath}/';</script>
  <script src="${pageContext.request.contextPath}/resources/js/xiuhua-admin-login.js?v=24" defer></script>
<script src="../front/assets/static-copy.js?v=24"></script>
</body>
</html>
