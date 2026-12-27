<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" isELIgnored="true" %>
<%
  response.setHeader("Cache-Control", "no-cache");
  String view = request.getParameter("view");
  if (view != null && view.startsWith("menu-admin")) {
    response.sendRedirect(request.getContextPath() + "/index.jsp?section=menu");
    return;
  }
%>
<!DOCTYPE html>

<html lang="ru">
<head>
<meta charset="utf-8"/>
<meta content="width=device-width, initial-scale=1" name="viewport"/>
<meta content="#f7f5f0" name="theme-color"/>
<meta content="Ресторан Сюхуа — меню китайской кухни, контакты и бронирование столиков. Санкт-Петербург, Аптекарская набережная, 12." name="description"/>
<title>Ресторан Сюхуа · Меню и контакты</title>
<link href="./assets/favicon.png?v=14.3.7" rel="icon" type="image/png"/>
<%@ include file="/WEB-INF/storefront/privacy-head.jspf" %>
<script src="./assets/locale.js?v=25"></script>
<script src="./assets/storefront.js?v=24"></script>
<link rel="stylesheet" href="./assets/cyrillic-font.css?v=1">
<link rel="stylesheet" href="./assets/storefront.css?v=29">
<link rel="stylesheet" href="./assets/navigation.css?v=26">
<link rel="stylesheet" href="./assets/menu.css?v=30">
<link rel="stylesheet" href="./assets/cart-drawer.css?v=22">
</head>
<body data-static-copy>
<%@ include file="/WEB-INF/storefront/header.jspf" %>
<main id="main">
<%@ include file="/WEB-INF/storefront/story.jspf" %>
<%@ include file="/WEB-INF/storefront/menu.jspf" %>
<%@ include file="/WEB-INF/storefront/contacts.jspf" %>
</main>
<%@ include file="/WEB-INF/storefront/footer.jspf" %>
<%@ include file="/WEB-INF/storefront/dish.jspf" %>
<%@ include file="/WEB-INF/storefront/cart.jspf" %>

<script src="./assets/static-copy.js?v=26"></script>
<script src="./assets/customer-session.js?v=24"></script>
<script src="./assets/navigation.js?v=26"></script>
<script src="./assets/gallery.js?v=29"></script>
<script src="./assets/cart-images.js?v=27"></script>
<script src="./assets/catalog.js?v=27"></script>
<script src="./assets/cart-state.js?v=24"></script>
<script src="./assets/cart-controls.js?v=24"></script>
<script src="./assets/favorites.js?v=24"></script>
<script src="./assets/dish-card.js?v=27"></script>
<script src="./assets/menu.js?v=30"></script>
<script src="./js/vue.js"></script>
<script src="./assets/cart-drawer.js?v=26"></script>
</body>
</html>
