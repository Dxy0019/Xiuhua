<%@ page contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title data-ru="Изменить пароль · Сюхуа">修改密码 · 秀华餐厅</title>
  <script src="../../../front/assets/locale.js?v=25"></script>
  <link rel="stylesheet" href="../../../resources/css/xiuhua-admin-form.css?v=20261227">
  <script src="../../../resources/js/xiuhua-admin-form.js?v=20261227" defer></script>
</head>
<body data-context="${pageContext.request.contextPath}/">
  <header><a href="../../../index.jsp" data-ru="← Панель управления">← 管理后台</a><h1 data-ru="Изменить пароль">修改密码</h1></header>
  <form id="addOrUpdateForm" method="post">
    <div class="form-row">
      <div class="form-group">
        <label for="oldPassword" data-ru="Текущий пароль">原密码</label>
        <input id="oldPassword" name="oldPassword" class="form-control" type="password" autocomplete="current-password" maxlength="256" required>
      </div>
      <div class="form-group">
        <label for="newPassword" data-ru="Новый пароль">新密码</label>
        <input id="newPassword" name="newPassword" class="form-control" type="password" autocomplete="new-password" minlength="8" maxlength="72" required>
      </div>
      <div class="form-group">
        <label for="confirmPassword" data-ru="Подтверждение пароля">确认密码</label>
        <input id="confirmPassword" name="confirmPassword" class="form-control" type="password" autocomplete="new-password" minlength="8" maxlength="72" required>
      </div>
      <div class="form-group">
        <p id="formStatus" role="alert"></p>
        <button id="submitBtn" type="submit" disabled data-ru="Сохранить">保存修改</button>
      </div>
    </div>
  </form>
</body>
</html>
