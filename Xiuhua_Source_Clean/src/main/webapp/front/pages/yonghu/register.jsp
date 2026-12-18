<%@ page language="java" contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<% if (com.utils.TestPhoneOtp.enabled() && com.utils.TestPhoneOtp.localHost(request.getServerName())) { response.sendRedirect(request.getContextPath()+"/front/pages/login/phone-test.jsp"); return; } %>
<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#f6f3ed">
  <title>顾客注册 / Регистрация · 秀华餐厅</title>
  <link rel="icon" type="image/png" href="../../assets/favicon.png">
  <link rel="stylesheet" href="../../assets/auth.css?v=7">
  <script src="../../assets/auth.js?v=7" defer></script>
</head>
<body data-auth-mode="register">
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
        <p class="auth-kicker">JOIN US · ПРИСОЕДИНЯЙТЕСЬ</p>
        <h1 class="auth-title" id="authTitle">从这一餐开始。</h1>
        <p class="auth-subtitle">创建账号，让每一次点餐都更方便。<br><span lang="ru">Создайте аккаунт, чтобы заказывать было удобнее.</span></p>
        <nav class="auth-tabs" aria-label="登录或注册">
          <a class="auth-tab" href="../login/login.jsp">登录 / Вход</a>
          <a class="auth-tab active" href="./register.jsp" aria-current="page">注册 / Регистрация</a>
        </nav>
        <form id="authForm" class="auth-form" autocomplete="on" novalidate>
          <div class="auth-field"><label for="gerenzhanghao">账号 <span>/ Логин</span></label><input class="auth-input" id="gerenzhanghao" name="gerenzhanghao" type="text" placeholder="3–32位字母或数字 / Логин" autocomplete="username" maxlength="32" required></div>
          <div class="auth-field"><label for="xingming">姓名 <span>/ Имя</span></label><input class="auth-input" id="xingming" name="xingming" type="text" placeholder="如何称呼您？ / Ваше имя" autocomplete="name" maxlength="60" required></div>
          <div class="auth-field"><label for="shoujihaoma">手机号码 <span>/ Телефон</span></label><input class="auth-input" id="shoujihaoma" name="shoujihaoma" type="tel" placeholder="+7 999 123 45 67" autocomplete="tel" maxlength="22" required></div>
          <div class="auth-field"><label for="mima">设置密码 <span>/ Пароль</span></label><div class="auth-input-wrap"><input class="auth-input has-toggle" id="mima" name="mima" type="password" placeholder="至少8位" autocomplete="new-password" minlength="8" maxlength="72" required><button class="auth-toggle" type="button" data-toggle-password="mima" aria-pressed="false">显示 / Показать</button></div></div>
          <div class="auth-field"><label for="confirmPassword">确认密码 <span>/ Повторите пароль</span></label><div class="auth-input-wrap"><input class="auth-input has-toggle" id="confirmPassword" name="confirmPassword" type="password" placeholder="再次输入密码" autocomplete="new-password" minlength="8" maxlength="72" required><button class="auth-toggle" type="button" data-toggle-password="confirmPassword" aria-pressed="false">显示 / Показать</button></div></div>
          <p id="authMessage" class="auth-message" aria-live="polite"></p>
          <button id="authSubmit" class="auth-submit" type="submit" data-label="创建账号 / Создать аккаунт"><span class="btn-text">创建账号 / Создать аккаунт</span><span class="arrow" aria-hidden="true">↗</span></button>
          <p class="auth-note">我们不会要求您填写身份证号码。手机号目前仅用于联系，不代表短信验证。<br><span lang="ru">Паспорт не требуется. Подтверждение номера по SMS пока не подключено.</span></p>
        </form>
      </main>
      <footer class="auth-footer"><span>© XIUHUA RESTAURANT</span><span>用心烹饪 · Готовим с душой</span></footer>
    </section>
    <aside class="auth-art" aria-label="秀华餐厅">
      <div class="art-top"><span>XIUHUA / 02</span><span>SAINT PETERSBURG</span></div>
      <div class="art-copy"><span class="eyebrow">A TABLE FOR EVERY MOMENT</span><h2>好味道，<br>从此刻开始。</h2><p lang="ru">Тёплые встречи начинаются здесь.</p><div class="art-mark"></div></div>
    </aside>
  </div>
</body>
</html>
