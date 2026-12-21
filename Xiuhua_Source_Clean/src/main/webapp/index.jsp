<%@ page language="java" contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<% response.setHeader("Cache-Control", "no-cache"); %>
<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#f5f4ef">
  <title>运营总览 · 秀华餐厅</title>
  <link rel="stylesheet" href="${pageContext.request.contextPath}/resources/css/xiuhua-overview.css?v=1">
</head>
<body data-context="${pageContext.request.contextPath}/">
  <a class="skip" href="#mainContent" data-ru="К содержанию">跳至内容</a>
  <div class="workspace">
    <aside class="sidebar">
      <a class="brand" href="${pageContext.request.contextPath}/index.jsp">
        <img src="${pageContext.request.contextPath}/front/assets/site-images/logo.png" width="46" height="46" alt="">
        <span><strong data-ru="Ресторан Сюхуа">秀华餐厅</strong><small data-ru="Панель управления">管理后台</small></span>
      </a>
      <nav class="navigation" aria-label="管理导航" data-ru-aria="Управление">
        <a aria-current="page" href="#mainContent" data-ru="Обзор">运营总览</a>
        <a href="${pageContext.request.contextPath}/jsp/modules/orders/list.jsp" data-ru="Заказы">订单管理</a>
        <a href="${pageContext.request.contextPath}/front/index.jsp?view=menu-admin-v4#menu" data-ru="Редактор меню">编辑菜品</a>
        <a href="${pageContext.request.contextPath}/jsp/modules/xiaochileixing/list.jsp" data-ru="Категории блюд">菜品分类</a>
        <a href="${pageContext.request.contextPath}/jsp/modules/yonghu/list.jsp" data-ru="Гости">顾客管理</a>
        <a href="${pageContext.request.contextPath}/jsp/modules/mendianxinxi/list.jsp" data-ru="Рестораны">门店管理</a>
        <a href="${pageContext.request.contextPath}/jsp/modules/yuyuexinxi/list.jsp" data-ru="Бронирования">预约管理</a>
        <details><summary data-ru="Настройки">系统管理</summary>
          <a href="${pageContext.request.contextPath}/jsp/modules/chat/list.jsp" data-ru="Поддержка">客服管理</a>
          <a href="${pageContext.request.contextPath}/jsp/modules/config/list.jsp" data-ru="Баннеры">轮播图管理</a>
        </details>
      </nav>
      <details class="account">
        <summary><span id="dashboardUser">管理员</span></summary>
        <a href="${pageContext.request.contextPath}/jsp/modules/center/info.jsp" id="dashboardProfile" data-ru="Профиль">个人资料</a>
        <a href="${pageContext.request.contextPath}/jsp/modules/center/updatePassword.jsp" data-ru="Изменить пароль">修改密码</a>
        <button id="dashboardLogout" type="button" data-ru="Выйти">退出登录</button>
      </details>
    </aside>
    <main id="mainContent" class="overview">
      <header class="overview-header">
        <time id="dashboardDate"></time>
        <div class="locale" role="group" aria-label="界面语言" data-ru-aria="Язык интерфейса">
          <button type="button" lang="zh-CN" data-locale="zh-CN" aria-pressed="true">中文</button>
          <button type="button" lang="ru" data-locale="ru" aria-pressed="false">Русский</button>
        </div>
      </header>
      <div class="page-title"><h1 data-ru="Обзор ресторана">运营总览</h1></div>
      <section class="metrics" aria-label="经营数据" data-ru-aria="Показатели ресторана">
        <article class="metric"><h2 data-ru="Всего заказов">订单总数</h2><strong id="statOrders">—</strong></article>
        <article class="metric metric-pending"><h2 data-ru="Ожидают принятия">待接单</h2><strong id="statPending">—</strong></article>
        <article class="metric"><h2 data-ru="Гости">顾客账户</h2><strong id="statCustomers">—</strong></article>
        <article class="metric"><h2 data-ru="Блюда в меню">菜品数量</h2><strong id="statDishes">—</strong></article>
      </section>
      <section class="orders" aria-labelledby="recentTitle">
        <div class="orders-heading"><h2 id="recentTitle" data-ru="Последние заказы">最近订单</h2><a href="${pageContext.request.contextPath}/jsp/modules/orders/list.jsp" data-ru="Все заказы →">全部订单 →</a></div>
        <div class="table-wrap" tabindex="0" role="region" aria-label="最近订单" data-ru-aria="Последние заказы">
          <table><thead><tr>
            <th scope="col" data-ru="Номер заказа">订单编号</th><th scope="col" data-ru="Блюда">菜品</th><th scope="col" data-ru="Сумма">金额</th><th scope="col" data-ru="Статус">状态</th><th scope="col" data-ru="Действие">操作</th>
          </tr></thead><tbody id="recentOrders"><tr><td colspan="5" class="xiuhua-empty" data-ru="Загрузка заказов…">正在读取订单…</td></tr></tbody></table>
        </div>
        <p id="dashboardError" role="status" hidden></p>
      </section>
    </main>
  </div>
  <script src="${pageContext.request.contextPath}/resources/js/xiuhua-dashboard-v13.2.js?v=overview-1"></script>
</body>
</html>
