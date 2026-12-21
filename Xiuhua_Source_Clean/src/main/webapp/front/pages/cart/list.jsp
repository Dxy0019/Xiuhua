<%@ page language="java" contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<%@ page isELIgnored="true" %>
<!doctype html>
<html lang="zh-CN">
<head>
<script>
  if (sessionStorage.getItem('accountTableName') === 'users' && sessionStorage.getItem('token')) {
    location.replace('../../index.jsp?view=menu-admin-v2#menu');
  }
</script>

  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="theme-color" content="#f7f4ef">
  <title>购物车 / Корзина · 秀华餐厅</title>
  <link rel="stylesheet" href="../../assets/cart-page.css?v=1">
</head>
<body>
<div id="app" v-cloak>
  <header class="xc-header">
    <a class="xc-brand" href="../../index.jsp"><span class="xc-mark">秀华</span><span>秀华餐厅 <small>XIUHUA RESTAURANT</small></span></a>
    <a class="xc-header-link" href="../../index.jsp#menu">← 继续点菜 <small lang="ru">Вернуться в меню</small></a>
  </header>

  <main class="xc-wrap">
    <p class="xc-eyebrow">YOUR SELECTION · ВАШ ВЫБОР</p>
    <div class="xc-titlebar">
      <div><h1>我的购物车 <em>/</em> <span>Корзина</span></h1><p class="xc-subtitle">挑选喜欢的味道，准备美好的一餐。 <span lang="ru">Любимые блюда для вашего стола.</span></p></div>
      <span class="xc-count" v-if="!loading && dataList.length">{{dataList.length}} 种菜品 · {{totalCount}} 份</span>
    </div>

    <div class="xc-feedback" v-if="loading" role="status">正在加载购物车… / Загружаем корзину…</div>
    <div class="xc-feedback xc-error" v-else-if="error" role="alert">{{error}} <a v-if="loginRequired" href="../login/login.jsp">登录 / Войти →</a><button v-else type="button" @click="loadCart">重试 / Повторить</button></div>
    <section class="xc-empty" v-else-if="!dataList.length">
      <span aria-hidden="true" class="xc-empty-illustration">♧</span>
      <h2>购物车还是空的</h2>
      <p lang="ru">В корзине пока нет блюд</p>
      <a class="xc-primary" href="../../index.jsp#menu">去看看菜单 <span lang="ru">Открыть меню →</span></a>
    </section>

    <div class="xc-layout" v-else>
      <section class="xc-panel" aria-label="已选菜品 / Выбранные блюда">
        <div class="xc-panel-heading"><h2>已选菜品 <small lang="ru">Ваш заказ</small></h2><span>{{totalCount}} 份 / порц.</span></div>
        <div class="xc-item" v-for="item in dataList" :key="item.id">
          <div class="xc-photo">
            <span aria-hidden="true" class="xc-photo-mark">秀</span>
            <img v-if="photo(item)" :src="photo(item)" :alt="item.goodname || '菜品图片'" loading="lazy" @error="photoError($event, item)">
          </div>
          <div class="xc-product">
            <div class="xc-product-top">
              <div><h3>{{item.goodname || '菜品 / Блюдо'}}</h3><span class="xc-product-sub">XIUHUA · Кухня ресторана</span></div>
              <button class="xc-remove" type="button" :disabled="isBusy(item)" @click="remove(item)" :aria-label="'删除菜品 ' + (item.goodname || '')">✕ <span>删除 <small>Удалить</small></span></button>
            </div>
            <div class="xc-product-bottom">
              <div class="xc-price">{{formatMoney(item.price)}} <small>× {{item.buynumber}}</small></div>
              <div class="xc-stepper" role="group" :aria-label="'数量 ' + (item.goodname || '')">
                <button type="button" @click="change(item,-1)" :disabled="isBusy(item)" aria-label="减少一份 / Уменьшить">−</button>
                <output aria-live="polite">{{item.buynumber}}</output>
                <button type="button" @click="change(item,1)" :disabled="isBusy(item)" aria-label="增加一份 / Увеличить">+</button>
              </div>
              <strong class="xc-line-total">{{formatMoney(Number(item.price) * Number(item.buynumber))}}</strong>
            </div>
          </div>
        </div>
      </section>
      <aside class="xc-summary" aria-label="订单金额 / Сумма заказа">
        <p class="xc-eyebrow">ORDER SUMMARY</p>
        <h2>订单汇总 <small lang="ru">Итог заказа</small></h2>
        <div class="xc-summary-row"><span>菜品数量 <small lang="ru">Количество</small></span><strong>{{totalCount}} 份</strong></div>
        <div class="xc-summary-row"><span>菜品小计 <small lang="ru">Стоимость блюд</small></span><strong>{{formatMoney(totalPrice)}}</strong></div>
        <p class="xc-delivery-note">配送费用以结算页面为准。 <span lang="ru">Доставка рассчитывается отдельно.</span></p>
        <div class="xc-total"><span>合计 <small lang="ru">Итого</small></span><strong>{{formatMoney(totalPrice)}}</strong></div>
        <button type="button" class="xc-primary xc-checkout" @click="checkout" :disabled="hasBusy">去结算 <small lang="ru">Оформить заказ</small> <b aria-hidden="true">→</b></button>
        <a href="../../index.jsp#menu" class="xc-more">＋ 继续点菜 / Добавить блюда</a>
      </aside>
    </div>
    <div class="xc-notice" v-if="notice" role="status" aria-live="polite">{{notice}}</div>
  </main>
  <footer class="xc-footer">© XIUHUA RESTAURANT · 秀华餐厅</footer>
</div>
<script src="../../js/vue.js"></script>
<script src="../../assets/cart-images.js?v=1"></script>
<script src="../../assets/cart-page.js?v=1"></script>
</body>
</html>
