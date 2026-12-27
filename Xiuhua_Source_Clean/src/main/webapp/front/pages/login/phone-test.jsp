<%@ page language="java" contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<% if (!com.utils.TestPhoneOtp.enabled() || !com.utils.TestPhoneOtp.localHost(request.getServerName())) { response.sendError(404); return; } response.setHeader("Cache-Control","no-store"); %>
<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#f6f3ed">
  <script src="../../assets/customer-session.js?v=24"></script>
  <%@ include file="/WEB-INF/storefront/privacy-head.jspf" %>
  <script src="../../assets/locale.js?v=25"></script><title>Вход по телефону</title><script>document.title=XHLocale.t('手机号登录','Вход по телефону')</script>
  <link rel="icon" type="image/png" href="../../assets/favicon.png">
  <link rel="stylesheet" href="../../assets/auth.css?v=26">
  <link rel="stylesheet" href="../../assets/agreements.css?v=1">
  <script src="../../assets/agreements.js?v=1" defer></script>
  <script src="../../assets/phone-otp-v14.js?v=25" defer></script>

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
        <p class="auth-kicker">本地测试 / Тестовый вход</p>
        <h1 class="auth-title" id="authTitle">手机号登录。</h1>
        <p class="auth-subtitle">首次验证自动登录，无需注册。 / Вход по номеру телефона, без пароля.</p>
        <form method="post" id="otpForm" class="auth-form" novalidate>
          <div class="auth-field"><label for="phone">手机号 / Телефон</label><div class="auth-input-wrap"><input class="auth-input" id="phone" type="tel" autocomplete="tel" value="+70000000001" maxlength="24"></div></div>
          <p class="auth-note">仅本地测试：+70000000001 或 +70000000002。不会发送真实短信。 / Тестовые номера +70000000001 и +70000000002. SMS не отправляется.</p>
          <%@ include file="/WEB-INF/account-terms.jspf" %>
          <button id="sendCode" class="auth-submit" type="button"><span class="btn-text">获取验证码 / Получить код</span></button>
          <div id="codeBlock" hidden><p id="testCode" class="auth-note" aria-live="polite"></p><div class="auth-field"><label for="code">验证码 / Код</label><div class="auth-input-wrap"><input class="auth-input" id="code" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]{6}"></div></div><button id="verifyCode" class="auth-submit" type="submit"><span class="btn-text">验证并登录 / Войти</span></button></div>
          <p id="authMessage" class="auth-message" aria-live="polite"></p>
          <p class="auth-note">测试会话最长30天 / Тестовая сессия до 30 дней.</p>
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
