<%@ page language="java" contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="theme-color" content="#f7f6f3">
  <title>管理系统登录 · 秀华餐厅</title>
  <link rel="icon" href="${pageContext.request.contextPath}/front/assets/favicon.png">
  <link rel="stylesheet" href="${pageContext.request.contextPath}/resources/css/xiuhua-admin-login.css?v=7">
</head>
<body>
  <div class="login-layout">
    <main class="login-panel" aria-labelledby="loginTitle">
      <header class="login-header"><a class="login-brand" href="${pageContext.request.contextPath}/front/index.jsp"><img src="${pageContext.request.contextPath}/front/assets/site-images/logo.png" width="46" height="46" alt="秀华餐厅 Logo"><span><strong>秀华餐厅</strong><small>XIUHUA RESTAURANT</small></span></a><a class="login-home" href="${pageContext.request.contextPath}/front/index.jsp">返回餐厅网站 ↗</a></header>
      <div class="login-main"><p class="login-eyebrow">RESTAURANT MANAGEMENT</p><h1 id="loginTitle">欢迎回来。</h1><p class="login-desc">登录秀华餐厅管理系统<br><span lang="ru">Вход в систему управления рестораном</span></p>
        <form id="adminLoginForm" novalidate>
          <fieldset class="login-role"><legend>登录身份 / Роль</legend><div class="role-options"><label><input type="radio" name="loginRole" value="users" checked><span>管理员 <small>Администратор</small></span></label><label><input type="radio" name="loginRole" value="yonghu"><span>用户 <small>Пользователь</small></span></label></div></fieldset>
          <label class="field" for="adminUsername"><span>账号 <small>/ Логин</small></span><input id="adminUsername" name="username" type="text" autocomplete="username" placeholder="请输入账号 / Ваш логин" maxlength="100" required></label>
          <label class="field" for="adminPassword"><span>密码 <small>/ Пароль</small></span><span class="password-wrap"><input id="adminPassword" name="password" type="password" autocomplete="current-password" placeholder="请输入密码 / Ваш пароль" required><button id="passwordToggle" type="button" aria-label="显示密码" aria-pressed="false">显示</button></span></label>
          <p id="loginError" class="login-error" role="alert" aria-live="polite"></p>
          <button class="login-submit" id="adminLoginSubmit" type="submit"><span>进入管理系统 / Войти</span><span aria-hidden="true">↗</span></button>
          <p class="login-help">顾客点餐请前往 <a href="${pageContext.request.contextPath}/front/pages/login/login.jsp">顾客登录 / Вход для гостей</a></p>
        </form>
      </div>
      <footer class="login-footer"><span>© XIUHUA RESTAURANT</span><span>SAINT PETERSBURG</span></footer>
    </main>
    <aside class="login-visual" aria-hidden="true"><div class="login-visual-top">XIUHUA / MANAGEMENT <span>01 — 02</span></div><div class="login-visual-bottom"><p>GOOD FOOD. GOOD MOMENTS.</p><h2>用心做好每一餐，<br>认真对待每一天。</h2><span lang="ru">Готовим с душой.</span></div></aside>
  </div>
  <script>window.XIUHUA_CONTEXT = '${pageContext.request.contextPath}/';</script>
  <script src="${pageContext.request.contextPath}/resources/js/xiuhua-admin-login.js?v=14.0" defer></script>
</body>
</html>
