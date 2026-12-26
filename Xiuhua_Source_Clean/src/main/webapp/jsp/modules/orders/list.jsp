<%@ page language="java" contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<!doctype html>
<html lang="zh-CN">
<head>
  <%@ include file="../../static/head.jsp" %>
  <meta name="theme-color" content="#f7f6f3">
  <title>订单工作台 · 秀华餐厅</title>
  <link rel="stylesheet" href="${pageContext.request.contextPath}/resources/css/xiuhua-orders-v11.css?v=11.0">
<style>.xho-payment-line{padding:10px 20px;display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:13px}</style>
</head>
<body class="xiuhua-orders-page">
  <div class="loading"><div class="spinner"><div class="double-bounce1"></div><div class="double-bounce2"></div></div></div>
  <div class="wrapper"><div id="content">
    <%@ include file="../../static/topNav.jsp" %>
    <div class="container menu-nav"><nav class="navbar navbar-expand-lg lochana-bg text-white"><button class="navbar-toggler" type="button" data-toggle="collapse" data-target="#navbarSupportedContent" aria-controls="navbarSupportedContent" aria-expanded="false" aria-label="展开导航"><span class="ti-menu"></span></button><div class="collapse navbar-collapse" id="navbarSupportedContent"><ul class="navbar-nav mr-auto" id="navUl"></ul></div></nav></div>
    <div class="container mt-0"><div class="row breadcrumb-bar"><div class="col-md-6"><h3 class="block-title">订单管理 <small>/ Управление заказами</small></h3></div><div class="col-md-6"><ol class="breadcrumb"><li class="breadcrumb-item"><a href="${pageContext.request.contextPath}/index.jsp">首页</a></li><li class="breadcrumb-item active">订单工作台</li></ol></div></div></div>
    <main class="container xho-workspace" id="xho-workspace">
      <section class="xho-hero"><div><p class="xho-eyebrow">XIUHUA RESTAURANT / ORDERS</p><h1>订单工作台</h1><p>查看完整订单、确认接单并管理制作进度 <span lang="ru">/ Управление заказами</span></p></div><div class="xho-hero-actions"><a href="${pageContext.request.contextPath}/index.jsp">← 返回总览</a><button id="xho-refresh" type="button" class="xho-btn xho-light">↻ 刷新订单</button></div></section>
      <section class="xho-metrics" aria-label="当前页面订单统计"><div><span>本页订单</span><strong id="xho-count-all">—</strong><small>Заказов на странице</small></div><div><span>等待接单</span><strong id="xho-count-new">—</strong><small>Ожидают принятия</small></div><div><span>制作中 / 配送中</span><strong id="xho-count-active">—</strong><small>В работе / В пути</small></div></section>
      <section class="xho-panel" aria-label="订单列表">
        <div class="xho-toolbar"><div class="xho-search"><label for="xho-search">订单编号 / 菜品 / 姓名 / 电话</label><input id="xho-search" type="search" placeholder="搜索订单 / Поиск" autocomplete="off" maxlength="120"></div><div class="xho-filter"><label for="xho-status">订单状态 / Статус</label><select id="xho-status"><option value="all">全部订单 / Все</option><option value="未支付">待接单 / Ожидают</option><option value="已接单">已接单 / Приняты</option><option value="制作中">制作中 / Готовится</option><option value="配送中">配送中 / В пути</option><option value="已完成">已完成 / Завершены</option><option value="已取消">已取消 / Отменены</option><option value="已支付">测试已支付 / Тестовые оплаченные</option><option value="awaiting_payment">未完成在线付款 / Без онлайн-оплаты</option><option value="legacy_paid">旧版已支付（未经核实） / Старый статус</option><option value="已发货">旧版已发货 / Старые отправленные</option></select></div></div>
        <div id="xho-note" class="xho-notice" role="status" aria-live="polite" hidden></div>
        <p class="xho-helper">付款状态独立于接单状态。仅测试付款，不是真实收款；取消订单不会退款。 / Только тестовая оплата. Отмена заказа не возвращает деньги.</p>
        <div class="xho-list" id="xho-list"><div class="xho-loading">正在加载订单… / Загрузка заказов…</div></div>
        <div class="xho-pager"><span id="xho-page-info">—</span><div><button type="button" id="xho-prev" class="xho-btn xho-outline">← 上一页</button><button type="button" id="xho-next" class="xho-btn xho-outline">下一页 →</button></div></div>
      </section>
      <footer class="xho-footer">© XIUHUA RESTAURANT · 秀华餐厅 <span>Xiuhua · V13.2 TEST</span></footer>
    </main>
  </div></div>
  <a href="#" id="back-to-top" class="back-to-top"><span class="ti-angle-up"></span></a>
  <%@ include file="../../static/foot.jsp" %>
  <script>
    <%@ include file="../../utils/menu.jsp" %>
    <%@ include file="../../static/setMenu.js" %>
    <%@ include file="../../utils/baseUrl.jsp" %>
    <%@ include file="../../static/logout.jsp" %>
    window.XIUHUA_ORDERS_CONTEXT = '${pageContext.request.contextPath}/';
    $(function () {
      if (!sessionStorage.getItem('token') || sessionStorage.getItem('accountTableName') !== 'users') {
        window.location.replace(baseUrl + 'jsp/login.jsp'); return;
      }
      setMenu();
      $('.dropdown-menu.profile h5').text(sessionStorage.getItem('username') || '管理员');
      <%@ include file="../../static/myInfo.js" %>
    });
  </script>
  <script defer src="${pageContext.request.contextPath}/resources/js/xiuhua-orders-v13.2.js?v=20261227"></script>
</body>
</html>
