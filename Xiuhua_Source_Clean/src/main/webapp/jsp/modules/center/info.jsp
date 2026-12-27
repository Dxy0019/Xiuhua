<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title data-ru="Профиль · Сюхуа">个人资料 · 秀华餐厅</title>
  <script src="../../../front/assets/locale.js?v=25"></script>
  <link rel="stylesheet" href="../../../resources/css/xiuhua-admin-form.css?v=20261227">
  <script src="../../../resources/js/xiuhua-admin-form.js?v=20261227" defer></script>
</head>
<body data-context="${pageContext.request.contextPath}/">
  <header><a href="../../../index.jsp" data-ru="← Панель управления">← 管理后台</a><h1 data-ru="Профиль">个人资料</h1></header>
  <form id="addOrUpdateForm" method="post">
    <div class="form-row">
      <div class="form-group">
        <label for="username" data-ru="Имя пользователя">用户名</label>
        <input id="username" name="username" class="form-control" autocomplete="username" maxlength="100" disabled required>
      </div>
      <div class="form-group">
        <p id="formStatus" role="alert"></p>
        <button id="submitBtn" type="submit" disabled data-ru="Сохранить">保存修改</button>
      </div>
    </div>
  </form>
</body>
</html>
