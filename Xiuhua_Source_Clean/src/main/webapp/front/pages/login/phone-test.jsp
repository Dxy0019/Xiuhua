<%@ page language="java" contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<% if (!com.utils.TestPhoneOtp.enabled() || !com.utils.TestPhoneOtp.localHost(request.getServerName())) { response.sendError(404); return; } response.setHeader("Cache-Control","no-store"); %>
<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#f6f3ed">
  <title>顾客登录 / Вход · 秀华餐厅</title>
  <link rel="icon" type="image/png" href="../../assets/favicon.png">
  <link rel="stylesheet" href="../../assets/auth.css?v=14.0">
  <script src="../../assets/phone-otp-v14.js?v=14.0" defer></script>
</head>
<body data-auth-mode="login">
  <div class="auth-shell">
    <section class="auth-left" aria-labelledby="authTitle">
      <header class="auth-top">
        <a class="auth-brand" href="../../index.jsp" aria-label="秀华餐厅首页">
          <img class="auth-logo" src="../../assets/site-images/logo.png" alt="秀华餐厅" width="49" height="49">
          <span class="auth-brand-words"><strong>秀华餐厅</strong><small>XIUHUA RESTAURANT</small></span>
        </a>
        <a class="auth-back" href="../../index.jsp">← 返回首页 / На главную</a>
      </header>
      <main class="auth-main">
        <p class="auth-kicker">XIUHUA · V14.0 OTP TEST</p>
        <h1 class="auth-title" id="authTitle">手机号登录。</h1>
        <p class="auth-subtitle">首次验证自动登录，无需注册。<br><span lang="ru">Вход по номеру телефона, без пароля.</span></p>
        <form id="otpForm" class="auth-form" novalidate>
          <div class="auth-field"><label for="phone">手机号 / Телефон</label><div class="auth-input-wrap"><input class="auth-input" id="phone" type="tel" autocomplete="tel" value="+70000000001" maxlength="24"></div></div>
          <p class="auth-note">仅本地测试：+70000000001 或 +70000000002。不会发送真实短信.<br>Тест: SMS не отправляется.</p>
          <button id="sendCode" class="auth-submit" type="button"><span class="btn-text">获取验证码 / Получить код</span></button>
          <div id="codeBlock" hidden><p id="testCode" class="auth-note" aria-live="polite"></p><div class="auth-field"><label for="code">验证码 / Код</label><div class="auth-input-wrap"><input class="auth-input" id="code" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]{6}"></div></div><button id="verifyCode" class="auth-submit" type="submit"><span class="btn-text">验证并登录 / Войти</span></button></div>
          <p id="authMessage" class="auth-message" aria-live="polite"></p>
          <p class="auth-note">测试会话最长30天 · Тестовая сессия до 30 дней.</p>
        </form>
      </main>
      <footer class="auth-footer"><span>© XIUHUA RESTAURANT</span><span>一桌好味，一段好时光。 / Вкус, который объединяет.</span></footer>
    </section>
    <aside class="auth-art" aria-label="秀华餐厅">
      <div class="art-top"><span>XIUHUA / 01</span><span>SAINT PETERSBURG</span></div>
      <div class="art-copy"><span class="eyebrow">GOOD FOOD · GOOD MOMENTS</span><h2>每一次相聚，<br>都值得回味。</h2><p lang="ru">Место, куда хочется возвращаться.</p><div class="art-mark"></div></div>
    </aside>
  </div>
</body>
</html>
