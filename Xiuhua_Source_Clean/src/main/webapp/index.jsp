<%@ page language="java" contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<%
  response.setHeader("Cache-Control", "no-cache");
  boolean menuEditor = "menu".equals(request.getParameter("section"));
%>
<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#ffffff">
  <link rel="stylesheet" href="${pageContext.request.contextPath}/resources/css/xiuhua-orders-v11.css?v=11.1">
  <title>运营总览 · 秀华餐厅</title>
  <link rel="stylesheet" href="${pageContext.request.contextPath}/resources/css/xiuhua-overview.css?v=24">
  <% if (menuEditor) { %>
  <link rel="stylesheet" href="front/assets/menu.css?v=30">
  <link rel="stylesheet" href="resources/css/xiuhua-admin-menu.css?v=24">
  <% } %>
<script src="front/assets/locale.js?v=25"></script>
</head>
<body data-context="${pageContext.request.contextPath}/">
  <a class="skip" href="#mainContent" data-ru="К содержанию">跳至内容</a>
  <header class="admin-bar">
    <a class="brand" href="${pageContext.request.contextPath}/index.jsp">
        <img src="${pageContext.request.contextPath}/front/assets/site-images/logo.png" width="46" height="46" alt="">
        <span><strong data-ru="Ресторан Сюхуа">秀华餐厅</strong></span>
      </a>
    <details class="language">
      <summary><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/></svg><span data-ru="Язык">语言</span></summary>
      <div class="locale choices" role="group" aria-label="界面语言" data-ru-aria="Язык интерфейса">
          <button type="button" lang="zh-CN" data-locale="zh-CN" aria-pressed="true">中文</button>
          <button type="button" lang="ru" data-locale="ru" aria-pressed="false">Русский</button>
        </div>
    </details>
    <details class="account">
        <summary><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-8 16-8 16 0"/></svg><span id="dashboardUser">管理员</span></summary><div class="choices">
        <a href="${pageContext.request.contextPath}/jsp/modules/center/info.jsp" id="dashboardProfile" data-ru="Профиль">个人资料</a>
        <a href="${pageContext.request.contextPath}/jsp/modules/center/updatePassword.jsp" data-ru="Изменить пароль">修改密码</a>
        <button id="dashboardLogout" type="button" data-ru="Выйти">退出登录</button>
      </div></details>
  </header>
  <div class="admin-trail">
    <a class="admin-home" href="./index.jsp" data-ru="Панель управления">管理后台</a>
    <span aria-hidden="true">›</span><span id="currentPage"></span>
    <time id="dashboardDate"></time>
  </div>
  <div class="workspace">
    <aside class="sidebar">
      <nav class="navigation" aria-label="管理导航" data-ru-aria="Управление">
        <a aria-current="page" href="./index.jsp" data-ru="Обзор">运营总览</a>
        <a href="${pageContext.request.contextPath}/index.jsp?section=orders" data-ru="Заказы">订单管理</a>
        <a href="${pageContext.request.contextPath}/index.jsp?section=menu" data-ru="Редактор меню">编辑菜品</a>
        <a href="${pageContext.request.contextPath}/index.jsp?section=xiaochileixing" data-ru="Категории блюд">菜品分类</a>
        <a href="${pageContext.request.contextPath}/index.jsp?section=yonghu" data-ru="Гости">顾客管理</a>
        <a href="${pageContext.request.contextPath}/index.jsp?section=mendianxinxi" data-ru="Рестораны">门店管理</a>
        <a href="${pageContext.request.contextPath}/index.jsp?section=yuyuexinxi" data-ru="Бронирования">预约管理</a>
        <div class="system"><span data-ru="Настройки">系统管理</span>
          <a href="${pageContext.request.contextPath}/index.jsp?section=chat" data-ru="Поддержка">客服管理</a>
          <a href="${pageContext.request.contextPath}/index.jsp?section=config" data-ru="Баннеры">轮播图管理</a>
        </div>
      </nav>
    </aside>
    <main id="mainContent" class="overview">
      <div id="overviewContent"<%= menuEditor ? " hidden" : "" %>>
      <div class="page-title"><h1 data-ru="Обзор ресторана">运营总览</h1></div>
      <section class="metrics" aria-label="经营数据" data-ru-aria="Показатели ресторана">
        <a class="metric" href="${pageContext.request.contextPath}/index.jsp?section=orders"><h2 data-ru="Всего заказов">订单总数</h2><strong id="statOrders">—</strong></a>
        <a class="metric" href="${pageContext.request.contextPath}/index.jsp?section=orders&amp;orderStatus=%E6%9C%AA%E6%94%AF%E4%BB%98"><h2 data-ru="Ожидают принятия">待接单</h2><strong id="statPending">—</strong></a>
        <a class="metric" href="${pageContext.request.contextPath}/index.jsp?section=yonghu"><h2 data-ru="Гости">顾客账户</h2><strong id="statCustomers">—</strong></a>
        <a class="metric" href="${pageContext.request.contextPath}/index.jsp?section=menu"><h2 data-ru="Блюда в меню">菜品数量</h2><strong id="statDishes">—</strong></a>
      </section>
      <section class="orders" aria-labelledby="recentTitle">
        <div class="orders-heading"><h2 id="recentTitle" data-ru="Последние заказы">最近订单</h2><a href="${pageContext.request.contextPath}/index.jsp?section=orders" data-ru="Все заказы →">全部订单 →</a></div>
        <div class="table-wrap" tabindex="0" role="region" aria-label="最近订单" data-ru-aria="Последние заказы">
          <table><thead><tr>
            <th scope="col" data-ru="Номер заказа">订单编号</th><th scope="col" data-ru="Блюда">菜品</th><th scope="col" data-ru="Сумма">金额</th><th scope="col" data-ru="Статус">状态</th><th scope="col" data-ru="Действие">操作</th>
          </tr></thead><tbody id="recentOrders"><tr><td colspan="5" class="xiuhua-empty" data-ru="Загрузка заказов…">正在读取订单…</td></tr></tbody></table>
        </div>
        <p id="dashboardError" role="status" hidden></p>
      </section>
      </div>
      <section id="moduleContent"<%= menuEditor ? "" : " hidden" %> aria-labelledby="moduleTitle">
        <h1 id="moduleTitle"></h1>
        <p id="moduleStatus" role="status" hidden></p>
        <div class="xho-workspace" id="adminOrderWorkspace" hidden>
          <div class="workspace-order-tools"><button id="xho-refresh" type="button" class="xho-btn xho-outline" data-ru="Обновить заказы">刷新订单</button></div>
      <section class="xho-metrics" aria-label="当前页面订单统计"><div><span data-ru="Заказов на странице">本页订单</span><strong id="xho-count-all">—</strong></div><div><span data-ru="Ожидают принятия">等待接单</span><strong id="xho-count-new">—</strong></div><div><span data-ru="В работе / В пути">制作中 / 配送中</span><strong id="xho-count-active">—</strong></div></section>
      <section class="xho-panel" aria-label="订单列表">
        <div class="xho-toolbar"><div class="xho-search"><label for="xho-search"><span data-ru="Номер заказа, блюдо, имя или телефон">订单编号、菜品、姓名或电话</span></label><input id="xho-search" type="search" placeholder="搜索订单" data-ru-placeholder="Поиск заказа" autocomplete="off" maxlength="120"></div><div class="xho-filter"><label for="xho-status"><span data-ru="Статус заказа">订单状态</span></label><select id="xho-status"><option value="all" data-ru="Все">全部订单</option><option value="未支付" data-ru="Ожидают">待接单</option><option value="已接单" data-ru="Приняты">已接单</option><option value="制作中" data-ru="Готовится">制作中</option><option value="配送中" data-ru="В пути">配送中</option><option value="已完成" data-ru="Завершены">已完成</option><option value="已取消" data-ru="Отменены">已取消</option><option value="已支付" data-ru="Тестовые оплаченные">测试已支付</option><option value="awaiting_payment" data-ru="Без онлайн-оплаты">未完成在线付款</option><option value="legacy_paid" data-ru="Старый статус">旧版已支付（未经核实）</option><option value="已发货" data-ru="Старые отправленные">旧版已发货</option></select></div></div>
        <div id="xho-note" class="xho-notice" role="status" aria-live="polite" hidden></div>
        <p class="xho-helper"><span data-ru="Только тестовая оплата. Отмена заказа не возвращает деньги.">仅测试付款。取消订单不会退款。</span></p>
        <div class="xho-list" id="xho-list"><div class="xho-loading" data-ru="Загрузка заказов…">正在加载订单…</div></div>
        <div class="xho-pager"><span id="xho-page-info">—</span><div><button type="button" id="xho-prev" class="xho-btn xho-outline"><span data-ru="← Назад">← 上一页</span></button><button type="button" id="xho-next" class="xho-btn xho-outline"><span data-ru="Далее →">下一页 →</span></button></div></div>
      </section>
        </div>
        <div id="adminDataWorkspace" hidden></div>
        <% if (menuEditor) { %>
        <div id="adminMenuWorkspace" data-static-copy>
          <button type="button" class="xho-btn xho-primary" id="menuAdminAdd" hidden>＋ 添加菜品 / Добавить блюдо</button>
          <p id="menuAdminNotice" role="status" hidden></p>
          <%@ include file="/WEB-INF/storefront/menu.jspf" %>
          <%@ include file="/WEB-INF/storefront/dish.jspf" %>
          <%@ include file="/WEB-INF/storefront/editor.jspf" %>
        </div>
        <% } %>
        <iframe id="moduleFrame" title="管理工作区" hidden></iframe>
      </section>
    </main>
  </div>
  <script src="${pageContext.request.contextPath}/resources/js/xiuhua-dashboard-v13.2.js?v=24"></script>
  <script src="${pageContext.request.contextPath}/resources/js/xiuhua-admin-data.js?v=24"></script>
  <script src="${pageContext.request.contextPath}/resources/js/xiuhua-admin-workspace.js?v=24"></script>
  <script src="${pageContext.request.contextPath}/resources/js/xiuhua-orders-v13.2.js?v=24"></script>
  <% if (menuEditor) { %>
  <script src="front/assets/static-copy.js?v=26"></script>
  <script src="front/assets/cart-images.js?v=27"></script>
  <script src="front/assets/catalog.js?v=27"></script>
  <script src="front/assets/menu-admin.js?v=27"></script>
  <script src="front/assets/dish-card.js?v=27"></script>
  <script src="front/assets/menu.js?v=30"></script>
  <% } %>
</body>
</html>
