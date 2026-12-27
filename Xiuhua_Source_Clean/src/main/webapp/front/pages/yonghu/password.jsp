<%@ page language="java" contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#f6f3ed">
  <script src="../../assets/customer-session.js?v=24"></script>
  <%@ include file="/WEB-INF/storefront/privacy-head.jspf" %>
  <script src="../../assets/locale.js?v=25"></script><title>Смена пароля</title><script>document.title=XHLocale.t('修改密码','Смена пароля')</script>
  <link rel="icon" type="image/png" href="../../assets/favicon.png">
  <link rel="stylesheet" href="../../assets/auth.css?v=26">
  <script src="../../assets/auth.js?v=25" defer></script>

<style>
html[data-localizing] body{visibility:hidden}
button[data-switch-language]{font:500 14px/1.3 "Xiuhua Cyrillic",Arial,sans-serif;cursor:pointer;background:transparent;color:#953537;border:0;padding:7px;white-space:nowrap;letter-spacing:0}
button[data-switch-language]:hover{text-decoration:underline}
@media(max-width:600px){button[data-switch-language]{font-size:12px;padding:4px}}
</style>
<script>document.documentElement.setAttribute('data-localizing','');window.addEventListener('DOMContentLoaded',()=>document.documentElement.removeAttribute('data-localizing'))</script>
</head>
<body data-static-copy data-auth-mode="password">
  <div class="auth-shell">
    <section class="auth-left" aria-labelledby="authTitle">
      <header class="auth-top"><a class="auth-brand" href="../../index.jsp"><img class="auth-logo" src="../../assets/site-images/logo.png" alt="秀华餐厅"><span class="auth-brand-words"><strong>秀华餐厅</strong><small>XIUHUA RESTAURANT</small></span></a><button type="button" data-switch-language></button><a class="auth-back" href="./center.jsp">← 个人中心 / Профиль</a></header>
      <main class="auth-main">
        <p class="auth-kicker">账户安全 / Безопасность</p><h1 class="auth-title" id="authTitle">修改密码。</h1>
        <p class="auth-subtitle">定期更新密码，让账号更安心。 / Обновите пароль для защиты аккаунта.</p>
        <form method="post" id="authForm" class="auth-form" novalidate>
          <div class="auth-field"><label for="currentPassword">原密码 / Текущий пароль</label><input class="auth-input" id="currentPassword" name="currentPassword" type="password" autocomplete="current-password" required></div>
          <div class="auth-field"><label for="newPassword">新密码 / Новый пароль</label><div class="auth-input-wrap"><input class="auth-input has-toggle" id="newPassword" name="newPassword" type="password" autocomplete="new-password" minlength="8" maxlength="72" required><button class="auth-toggle" type="button" data-toggle-password="newPassword" aria-pressed="false">显示 / Показать</button></div></div>
          <div class="auth-field"><label for="confirmPassword">确认新密码 / Повторите пароль</label><input class="auth-input" id="confirmPassword" name="confirmPassword" type="password" autocomplete="new-password" minlength="8" maxlength="72" required></div>
          <p id="authMessage" class="auth-message" aria-live="polite"></p>
          <button id="authSubmit" class="auth-submit" type="submit" data-label="保存新密码 / Сохранить"><span class="btn-text">保存新密码 / Сохранить</span><span class="arrow" aria-hidden="true">↗</span></button>
          <p class="auth-note">修改后需要重新登录。 / После смены пароля потребуется повторный вход.</p>
        </form>
      </main>
      <div class="xh-policy-links" data-xh-policy-links></div>
      <footer class="auth-footer"><span>© XIUHUA RESTAURANT</span><span>账户安全 / Безопасность аккаунта</span></footer>
    </section>
    <aside class="auth-art"><div class="art-top"><span>XIUHUA / 03</span><span>圣彼得堡 / Санкт-Петербург</span></div><div class="art-copy"><span class="eyebrow">账户安全 / Безопасность</span><h2>用心守护，每一次相聚。 / Ваша безопасность важна для нас.</h2><div class="art-mark"></div></div></aside>
  </div>
<script src="../../assets/static-copy.js?v=26"></script>
</body>
</html>
