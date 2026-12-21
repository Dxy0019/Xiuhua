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
  <meta name="theme-color" content="#173e32">
  <title>确认订单 / Оформление заказа · 秀华餐厅</title>
  <link rel="stylesheet" href="../../assets/checkout.css?v=8.0">
</head>
<body>
<div id="app" v-cloak>
  <header class="xh-header">
    <div class="xh-header-inner">
      <a class="xh-brand" href="../../index.jsp" aria-label="秀华餐厅 / Xiuhua">
        <img src="../../assets/site-images/logo.png" alt="秀华餐厅" class="xh-logo" onerror="this.style.display='none'">
        <span class="xh-brand-text"><strong>秀华餐厅</strong><small>XIUHUA RESTAURANT</small></span>
      </a>
      <a class="xh-back" href="../cart/list.jsp"><span aria-hidden="true">←</span> 返回购物车 <small>/ В корзину</small></a>
    </div>
  </header>

  <main class="xh-shell">
    <div class="xh-eyebrow">XIUHUA <span>·</span> YOUR ORDER</div>
    <div class="xh-titlebar">
      <div><h1>确认订单</h1><p>Оформление заказа <span class="xh-dot">·</span> 认真做好每一份美味</p></div>
      <div class="xh-step"><span>01 <b>购物车</b></span><i></i><span class="current">02 <b>确认订单</b></span><i></i><span>03 <b>完成</b></span></div>
    </div>

    <div v-if="success" class="xh-success xh-panel" role="status">
      <div class="xh-success-icon">✓</div>
      <h2>{{paymentReturn?'测试付款结果':'订单已提交'}}</h2><p>{{paymentReturn?'Результат тестовой оплаты':'Заказ оформлен · 等待餐厅确认'}}</p>
      <div class="xh-success-number">订单编号 / № заказа<br><strong>{{success.orderId}}</strong></div>
      <p class="xh-muted" v-if="paymentState!=='succeeded'">仅测试支付，不会扣真实款。外卖配送费尚未计入。<br>Тестовая оплата без списания реальных денег. Доставка не включена.</p>
      <p v-else class="xh-muted">模拟付款已成功，不代表餐厅已接单。<br>Тестовая оплата успешна. Ожидайте подтверждения ресторана.</p>
      <p id="xh-test-pay-status" role="status" aria-live="polite" style="font-weight:600;overflow-wrap:anywhere;white-space:normal">{{paymentMessage}}</p>
      <div class="xh-success-actions">
        <button v-if="paymentState!=='succeeded'" type="button" class="xh-primary-link" id="xh-test-pay-btn" style="border:0;font:inherit;padding:12px 19px" :disabled="paymentBusy || !validPaymentOrder" @click="startTestPayment">{{paymentBusy?'处理中 / Обработка…':'继续测试付款 / Продолжить оплату'}}</button>
        <button type="button" class="xh-secondary-link" style="border:1px solid #d5e0d9;background:white" :disabled="paymentBusy || !validPaymentOrder" @click="refreshTestPayment">查询支付状态 / Проверить оплату</button>
        <a class="xh-primary-link" href="../order/list.jsp">查看我的订单 / Мои заказы</a><a href="../../index.jsp#menu" class="xh-secondary-link">继续选菜 / В меню</a>
      </div>
      <p style="font-size:11px;color:#819086;margin-top:18px">Xiuhua · V13.2 TEST</p>
    </div>

    <div v-if="error && !success" class="xh-global-error" role="alert">{{error}}</div>
    <div v-if="!success" class="xh-columns">
      <section class="xh-main">
        <div class="xh-panel xh-mode-panel">
          <div class="xh-section-heading"><div><span class="xh-section-number">01</span><h2>取餐方式 <small>/ Способ получения</small></h2></div></div>
          <div class="xh-mode-switch" role="group" aria-label="取餐方式">
            <button type="button" :class="['xh-mode', {active:mode==='delivery'}]" :aria-pressed="mode==='delivery'" @click="mode='delivery'">
              <span class="xh-mode-symbol">↗</span><span><strong>外卖配送</strong><small>Доставка</small></span><span class="xh-mode-check">✓</span>
            </button>
            <button type="button" :class="['xh-mode', {active:mode==='pickup'}]" :aria-pressed="mode==='pickup'" @click="mode='pickup'">
              <span class="xh-mode-symbol">⌂</span><span><strong>到店自取</strong><small>Самовывоз</small></span><span class="xh-mode-check">✓</span>
            </button>
          </div>
        </div>

        <div class="xh-panel" v-if="mode==='delivery'">
          <div class="xh-section-heading"><div><span class="xh-section-number">02</span><h2>配送地址 <small>/ Адрес доставки</small></h2></div><button class="xh-text-btn" type="button" @click="startNew">＋ 新增地址 / Новый адрес</button></div>
          <div v-if="loadingAddresses" class="xh-loading">正在加载常用地址… / Загрузка адресов…</div>
          <div v-else-if="addresses.length" class="xh-address-grid">
            <button v-for="a in addresses" :key="a.id" type="button" :class="['xh-address-card',{selected:!showAddressForm && selectedAddressId===a.id}]" @click="chooseAddress(a)">
              <span class="xh-address-top"><strong>{{a.name}}</strong><em v-if="a.isdefault==='是'">默认 / Основной</em><span class="xh-radio"></span></span>
              <span class="xh-address-phone">{{a.phone}}</span>
              <span class="xh-address-line">{{a.address}}</span>
            </button>
          </div>
          <div v-if="!loadingAddresses && !addresses.length" class="xh-empty-address">还没有保存的配送地址。请在下方填写。<br><small>Адресов пока нет. Добавьте новый адрес ниже.</small></div>
          <div v-if="!showAddressForm && selectedAddress" class="xh-address-tools"><button type="button" @click="editAddress(selectedAddress)">编辑此地址 / Изменить</button><button type="button" @click="removeAddress(selectedAddress)" class="danger">删除 / Удалить</button></div>
          <div v-if="showAddressForm" class="xh-address-form">
            <div class="xh-form-title">{{editingId?'编辑地址 / Редактировать адрес':'新增配送地址 / Новый адрес'}}</div>
            <div class="xh-form-grid">
              <label class="xh-field"><span>收货人姓名 <small>/ Имя получателя</small><b>*</b></span><input v-model.trim="addressForm.name" maxlength="80" autocomplete="name" placeholder="例如：Александр"></label>
              <label class="xh-field"><span>联系电话 <small>/ Телефон</small><b>*</b></span><input v-model.trim="addressForm.phone" maxlength="24" type="tel" autocomplete="tel" placeholder="+7 999 123-45-67"></label>
              <label class="xh-field full"><span>街道及门牌号 <small>/ Улица и номер дома</small><b>*</b></span><input v-model.trim="addressForm.street" maxlength="170" autocomplete="street-address" placeholder="Санкт-Петербург, Невский проспект, д. 28"></label>
              <label class="xh-field"><span>公寓 <small>/ Квартира</small></span><input v-model.trim="addressForm.apartment" maxlength="15" placeholder="25"></label>
              <label class="xh-field"><span>楼层 <small>/ Этаж</small></span><input v-model.trim="addressForm.floor" maxlength="10" placeholder="4"></label>
              <label class="xh-field"><span>单元 <small>/ Подъезд</small></span><input v-model.trim="addressForm.entrance" maxlength="10" placeholder="2"></label>
              <label class="xh-field"><span>门禁 <small>/ Домофон</small></span><input v-model.trim="addressForm.intercom" maxlength="15" placeholder="25К"></label>
              <label class="xh-field full"><span>配送备注 <small>/ Комментарий курьеру</small></span><textarea v-model.trim="addressForm.note" maxlength="80" rows="2" placeholder="例如：请不要按门铃 / Не звонить в дверь"></textarea></label>
            </div>
            <label class="xh-check"><input type="checkbox" v-model="addressForm.isDefault"><span>设为默认地址 / Сделать основным адресом</span></label>
            <div class="xh-form-actions"><button class="xh-button-primary" type="button" :disabled="savingAddress" @click="saveAddress">{{savingAddress?'保存中…':'保存并选择地址 / Сохранить адрес'}}</button><button v-if="addresses.length" class="xh-button-quiet" type="button" @click="cancelAddressForm">取消 / Отмена</button></div>
          </div>
          <div class="xh-hint">目前暂不使用地图定位，请填写完整街道、门牌号及门禁信息。<br>Пока без карты: укажите полный адрес доставки.</div>
        </div>

        <div class="xh-panel" v-if="mode==='pickup'">
          <div class="xh-section-heading"><div><span class="xh-section-number">02</span><h2>取餐联系人 <small>/ Контактные данные</small></h2></div></div>
          <p class="xh-intro">请留下姓名和俄罗斯手机号，方便餐厅联系您确认取餐。<br>Оставьте имя и телефон для подтверждения самовывоза.</p>
          <div class="xh-form-grid">
            <label class="xh-field"><span>姓名 <small>/ Имя</small><b>*</b></span><input v-model.trim="pickup.name" maxlength="80" autocomplete="name" placeholder="例如：Александр"></label>
            <label class="xh-field"><span>联系电话 <small>/ Телефон</small><b>*</b></span><input v-model.trim="pickup.phone" maxlength="24" type="tel" autocomplete="tel" placeholder="+7 999 123-45-67"></label>
          </div>
          <div class="xh-hint">取餐时间和门店由餐厅确认。 / Время и место выдачи подтвердит ресторан.</div>
        </div>

        <div class="xh-panel xh-dishes">
          <div class="xh-section-heading"><div><span class="xh-section-number">03</span><h2>订单明细 <small>/ Ваш заказ</small></h2></div><span class="xh-count">{{totalCount}} 件 / поз.</span></div>
          <div v-if="!items.length" class="xh-empty-address">购物车为空。<a href="../../index.jsp#menu">去选菜 / В меню</a></div>
          <div v-for="(item,index) in items" :key="index" class="xh-dish-row">
            <div class="xh-dish-photo"><img :src="photo(item)" @error="photoError($event)" alt="" loading="lazy"></div>
            <div class="xh-dish-name"><strong>{{item.goodname}}</strong><small>{{money(item.price)}} × {{item.buynumber}}</small></div>
            <span class="xh-dish-qty">× {{item.buynumber}}</span>
            <strong class="xh-dish-total">{{money(Number(item.price)*Number(item.buynumber))}}</strong>
          </div>
          <div class="xh-dish-footer"><span>需要修改菜品数量？ / Изменить количество?</span><a href="../cart/list.jsp">返回购物车 →</a></div>
        </div>
      </section>

      <aside class="xh-aside">
        <div class="xh-panel xh-summary">
          <div class="xh-summary-heading">订单汇总 <small>/ Итого</small></div>
          <div class="xh-summary-row"><span>菜品小计 / Блюда</span><strong>{{money(subtotal)}}</strong></div>
          <div class="xh-summary-row"><span>配送费 / Доставка</span><span>{{mode==='pickup'?'0 ₽':'待确认 / Уточняется'}}</span></div>
          <div class="xh-summary-divider"></div>
          <div class="xh-summary-total"><span>菜品合计 <small>/ Сумма блюд</small></span><strong>{{money(subtotal)}}</strong></div>
          <p class="xh-summary-note" v-if="mode==='delivery'">仅模拟菜品金额，配送费尚未计入；不会真实扣款。<br>Тестовая оплата только блюд, доставка не включена.</p>
          <p class="xh-summary-note" v-else>提交后进入 ЮKassa 模拟支付，不会真实扣款。<br>После оформления — тестовая оплата ЮKassa.</p>
          <div v-if="error" class="xh-error" role="alert">{{error}}</div>
          <button class="xh-submit" type="button" :disabled="submitting || loadingAddresses || !items.length || loadingPrices || !priceReady" @click="submitOrder">{{submitting?'正在提交 / Отправка…':'提交并付款 / Оформить и оплатить'}} <span>→</span></button>
          <div class="xh-lock">♧ 测试模式 · 不会真实扣款<br>Тестовый режим без реального списания</div>
        </div>
        <div class="xh-support"><strong>需要帮助？ / Нужна помощь?</strong><span>请联系餐厅工作人员确认配送范围及费用。</span></div>
      </aside>
    </div>
  </main>
  <footer class="xh-footer">© XIUHUA RESTAURANT <span>·</span> 用心做好每一道菜</footer>
</div>
<script src="../../js/vue.js"></script>
<script src="../../assets/cart-images.js?v=1"></script>
<script src="../../assets/checkout-v13.2.js?v=13.2"></script>
</body>
</html>
