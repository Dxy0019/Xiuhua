<%@ page language="java" contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<!doctype html>
<html lang="zh-CN">
<head>
  <%@ include file="jsp/static/head.jsp" %>
  <meta name="theme-color" content="#f7f6f3">
  <link rel="stylesheet" href="${pageContext.request.contextPath}/resources/css/xiuhua-orders-v11.css?v=11.0">
  <title>运营总览 · 秀华餐厅</title>
</head>
<body class="xiuhua-dashboard-page">
  <div class="loading"><div class="spinner"><div class="double-bounce1"></div><div class="double-bounce2"></div></div></div>
  <div class="wrapper"><div id="content">
    <%@ include file="jsp/static/topNav.jsp" %>
    <div class="container menu-nav">
      <nav class="navbar navbar-expand-lg lochana-bg text-white">
        <button class="navbar-toggler" type="button" data-toggle="collapse" data-target="#navbarSupportedContent" aria-controls="navbarSupportedContent" aria-expanded="false" aria-label="打开菜单"><span class="ti-menu"></span></button>
        <div class="collapse navbar-collapse" id="navbarSupportedContent"><ul class="navbar-nav mr-auto" id="navUl"></ul></div>
      </nav>
    </div>
    <div class="container mt-0"><div class="row breadcrumb-bar"><div class="col-md-6"><h3 class="block-title">运营总览 <small>/ Обзор</small></h3></div><div class="col-md-6"><ol class="breadcrumb"><li class="breadcrumb-item"><span class="ti-home" aria-hidden="true"></span></li></ol></div></div></div>
    <main class="container xiuhua-dashboard" id="mainContent">
      <section class="xiuhua-welcome" aria-labelledby="welcomeTitle">
        <div class="xiuhua-welcome-text">
          <p class="xiuhua-overline">XIUHUA RESTAURANT <span>·</span> CONTROL CENTER</p>
          <h1 id="welcomeTitle">欢迎回来，<span id="dashboardUser">管理员</span>。</h1>
          <p>今天也让每一份订单，都被认真对待。<br><span lang="ru">Все заказы и управление рестораном — в одном месте.</span></p>
          <a href="${pageContext.request.contextPath}/jsp/modules/orders/list.jsp" class="xiuhua-hero-action">查看订单 <span aria-hidden="true">↗</span></a>
        </div>
        <div class="xiuhua-welcome-side"><span>SAINT PETERSBURG</span><span id="dashboardDate">—</span><strong>秀<br>华</strong><small>GOOD FOOD. GOOD MOMENTS.</small></div>
      </section>
      <section class="xiuhua-stats" aria-label="经营数据">
        <article class="xiuhua-stat"><div class="xiuhua-stat-top"><span>订单总数</span><span class="ti-receipt" aria-hidden="true"></span></div><strong id="statOrders">—</strong><small>Всего заказов</small></article>
        <article class="xiuhua-stat"><div class="xiuhua-stat-top"><span>待接单订单</span><span class="ti-time" aria-hidden="true"></span></div><strong id="statPending">—</strong><small>Ожидают принятия</small></article>
        <article class="xiuhua-stat"><div class="xiuhua-stat-top"><span>顾客账户</span><span class="ti-user" aria-hidden="true"></span></div><strong id="statCustomers">—</strong><small>Клиенты</small></article>
        <article class="xiuhua-stat"><div class="xiuhua-stat-top"><span>菜品数量</span><span class="ti-book" aria-hidden="true"></span></div><strong id="statDishes">—</strong><small>Блюда в системе</small></article>
      </section>
      <div class="xiuhua-content-grid">
        <section class="xiuhua-panel" aria-labelledby="recentTitle">
          <div class="xiuhua-panel-heading"><div><span class="xiuhua-section-label">ORDERS</span><h2 id="recentTitle">最近订单 <small>/ Последние заказы</small></h2></div><a href="${pageContext.request.contextPath}/jsp/modules/orders/list.jsp">全部订单 ↗</a></div>
          <div class="xiuhua-table-wrap"><table class="xiuhua-order-table"><thead><tr><th>订单编号</th><th>菜品</th><th>金额</th><th>状态</th><th>操作</th></tr></thead><tbody id="recentOrders"><tr><td colspan="5" class="xiuhua-empty">正在读取订单… / Загрузка заказов…</td></tr></tbody></table></div>
          <p id="dashboardError" class="xiuhua-dashboard-error" role="status" hidden></p>
        </section>
        <aside class="xiuhua-panel xiuhua-quick" aria-labelledby="quickTitle"><span class="xiuhua-section-label">QUICK ACCESS</span><h2 id="quickTitle">快捷管理 <small>/ Быстрый доступ</small></h2>
          <a href="${pageContext.request.contextPath}/jsp/modules/orders/list.jsp"><span class="xiuhua-quick-icon ti-receipt"></span><span><strong>订单管理</strong><small>Заказы</small></span><span class="xiuhua-chevron">↗</span></a>
          <a href="${pageContext.request.contextPath}/front/index.jsp?view=menu-admin#menu"><span class="xiuhua-quick-icon ti-pencil"></span><span><strong>在首页编辑菜品</strong><small>Редактировать меню на сайте</small></span><span class="xiuhua-chevron">↗</span></a>
          <a href="${pageContext.request.contextPath}/jsp/modules/xiaochixinxi/list.jsp"><span class="xiuhua-quick-icon ti-book"></span><span><strong>菜品管理</strong><small>Меню</small></span><span class="xiuhua-chevron">↗</span></a>
          <a href="${pageContext.request.contextPath}/jsp/modules/yonghu/list.jsp"><span class="xiuhua-quick-icon ti-user"></span><span><strong>顾客管理</strong><small>Клиенты</small></span><span class="xiuhua-chevron">↗</span></a>
          <a href="${pageContext.request.contextPath}/jsp/media-manager.html"><span class="xiuhua-quick-icon ti-image"></span><span><strong>图片管理</strong><small>Фотографии</small></span><span class="xiuhua-chevron">↗</span></a>
        </aside>
      </div>
      <footer class="xiuhua-dashboard-footer"><span>© XIUHUA RESTAURANT · 秀华餐厅</span><span>Xiuhua · V13.2 TEST</span></footer>
    </main>
  </div></div>
  <a id="back-to-top" href="#" class="back-to-top"><span class="ti-angle-up"></span></a>
  <%@ include file="jsp/static/foot.jsp" %>
  <script>
    <%@ include file="jsp/utils/menu.jsp" %>
    <%@ include file="jsp/static/setMenu.js" %>
    <%@ include file="jsp/utils/baseUrl.jsp" %>
    <%@ include file="jsp/static/logout.jsp" %>
    $(function () {
      var token = sessionStorage.getItem('token');
      var table = sessionStorage.getItem('accountTableName');
      if (!token || token === 'null' || !table) { window.location.replace(baseUrl + 'jsp/login.jsp'); return; }
      setMenu();
      var username = sessionStorage.getItem('username') || '管理员';
      document.getElementById('dashboardUser').textContent = username;
      $('.dropdown-menu.profile h5').text(username);
      <%@ include file="jsp/static/myInfo.js" %>
    });
  </script>
  <script src="${pageContext.request.contextPath}/resources/js/xiuhua-dashboard-v13.2.js?v=13.2"></script>
</body>
</html>
