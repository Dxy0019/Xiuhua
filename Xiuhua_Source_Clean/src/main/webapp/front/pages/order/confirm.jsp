<%@ page language="java" contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<%@ page isELIgnored="true" %>
<!doctype html>
<html lang="ru">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="theme-color" content="#953537">
  <link rel="stylesheet" href="../../assets/agreements.css?v=1">
  <title>Оформление заказа · 秀华餐厅</title>
  <script>
    if (sessionStorage.getItem('accountTableName') === 'users' && sessionStorage.getItem('token')) {
      location.replace('../../../index.jsp?section=menu');
    }
  </script>
  <link rel="stylesheet" href="../../assets/cyrillic-font.css?v=1">
  <link rel="stylesheet" href="../../assets/checkout.css?v=12">
  <%@ include file="/WEB-INF/storefront/privacy-head.jspf" %>
  <script src="../../assets/locale.js?v=25"></script>
</head>
<body>
<div id="app" v-cloak>
  <header>
    <a class="brand" href="../../index.jsp"><img src="../../assets/site-images/logo.png" alt="">{{t('秀华餐厅','Ресторан Сюхуа')}}</a>
    <button class="lang" @click="toggleLanguage">{{lang==='ru'?'中文':'Русский'}}</button>
  </header>
  <main>
    <nav><a href="../../index.jsp">{{t('首页','Главная')}}</a> ›
      <a href="../../index.jsp?cart=1#menu">{{t('购物车','Корзина')}}</a> ›
      {{t('确认订单','Оформление заказа')}}
    </nav>
    <section v-if="success" role="status" class="success">
      <h1>{{t('订单已提交','Заказ оформлен')}}</h1>
      <p>№ {{success.orderId}}</p>
      <p v-if="success.subtotal!=null">{{success.deliveryFee==null?t('菜品小计','Сумма блюд'):t('合计','Итого')}} {{money(success.subtotal + (success.deliveryFee || 0))}}</p>
      <p>{{t('订单尚未付款，请等待餐厅确认。','Заказ не оплачен. Ожидайте подтверждения ресторана.')}}</p>
      <a class="primary" href="../account/hub.jsp?view=orders">{{t('我的订单','Мои заказы')}}</a>
    </section>
    <template v-else>
      <h1>{{t('确认订单','Оформление заказа')}}</h1>
      <p role="alert" v-if="error">{{message(error)}}</p>
      <dialog ref="addressDialog" aria-labelledby="address-title" @cancel="cancelDialog" @click.self="closeAddress">
        <div class="address-layout">
          <button class="close" :aria-label="t('关闭','Закрыть')" :disabled="savingAddress" @click="closeAddress">×</button>
          <form class="address-panel" @submit.prevent="confirmAddress">
            <h2 id="address-title">{{t('填写配送地址','Укажите адрес доставки')}}</h2>
            <fieldset :disabled="savingAddress || loadingAddresses">
              <select v-if="addresses.length" :aria-label="t('常用地址','Мои адреса')" :value="editingId || ''" @change="switchAddress($event.target.value)">
                <option value="">{{t('＋ 新增地址','＋ Новый адрес')}}</option>
                <option v-for="a in addresses" :key="a.id" :value="a.id">{{displayAddress(a.address)}}</option>
              </select>
              <div class="fields">
                <label class="wide">{{t('街道和门牌号','Адрес')}} *
                  <input autofocus v-model.trim="addressForm.street" @input="mapUrl=''" maxlength="200" autocomplete="street-address" :placeholder="t('圣彼得堡，…','Санкт-Петербург, …')">
                </label>
                <div class="wide">
                  <p class="map-note" id="map-note">{{t('点击加载会向 Yandex 发送街道和门牌号及设备网络信息。无需加载地图也可保存地址。','При загрузке карты Яндекс получит улицу, номер дома и сетевые данные устройства. Адрес можно сохранить без карты.')}}</p>
                  <button class="locate" type="button" aria-describedby="map-note" :disabled="!addressForm.street" @click="mapUrl ? mapUrl='' : showStreet()">{{mapUrl ? t('关闭地图','Закрыть карту') : t('允许并加载 Yandex 地图','Разрешить и загрузить Яндекс Карты')}}</button>
                </div>
                <label>{{t('公寓','Кв./офис')}}<input v-model.trim="addressForm.apartment" maxlength="15"></label>
                <label>{{t('单元','Подъезд')}}<input v-model.trim="addressForm.entrance" maxlength="10"></label>
                <label>{{t('楼层','Этаж')}}<input v-model.trim="addressForm.floor" maxlength="10"></label>
              </div>
              <label class="check"><input type="checkbox" v-model="hasIntercom">{{t('门禁','Домофон')}}</label>
              <label v-if="hasIntercom" class="fields code"><input v-model.trim="addressForm.intercom" maxlength="15" :placeholder="t('门禁码','Код домофона')"></label>
              <div class="fields recipient">
                <label>{{t('收货人','Имя')}} *<input v-model.trim="addressForm.name" maxlength="80" autocomplete="name"></label>
                <label>{{t('手机号','Телефон')}} *<input v-model.trim="addressForm.phone" maxlength="24" type="tel" autocomplete="tel"></label>
                <label class="wide">{{t('配送备注','Комментарий курьеру')}}<input v-model.trim="addressForm.note" maxlength="80"></label>
              </div>
              <label class="check"><input type="checkbox" v-model="addressForm.isDefault">{{t('设为默认地址','Сделать основным адресом')}}</label>
              <p v-if="addressError" role="alert">{{message(addressError)}}</p>
              <div class="actions">
                <button class="primary" type="submit">{{savingAddress?t('保存中…','Сохранение…'):t('送到这里','Доставить сюда')}}</button>
                <button v-if="editingId" type="button" @click="removeAddress">{{t('删除','Удалить')}}</button>
              </div>
            </fieldset>
          </form>
          <div class="map" :class="{'map-off':!mapUrl}">
            <div v-if="!mapUrl" class="map-placeholder">
              <svg viewBox="0 0 48 48" width="48" height="48" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M24 43S9 27 9 18a15 15 0 0 1 30 0c0 9-15 25-15 25Z"/><circle cx="24" cy="18" r="5"/></svg>
              <strong>{{t('地图尚未加载','Карта не загружена')}}</strong>
              {{t('如需查看，请输入街道和门牌号，再允许加载地图。','Чтобы увидеть адрес на карте, укажите улицу и дом и разрешите загрузку карты.')}}
            </div>
            <iframe v-if="mapUrl" :src="mapUrl" :title="t('圣彼得堡地图','Карта Санкт-Петербурга')" referrerpolicy="no-referrer"></iframe>
          </div>
        </div>
      </dialog>
      <div class="columns">
        <fieldset :disabled="savingAddress || submitting || loadingAddresses">
          <div class="switch">
            <button :aria-pressed="delivery" @click="mode='delivery'">{{t('外卖配送','Доставка')}}</button>
            <button :aria-pressed="!delivery" @click="mode='pickup'">{{t('到店自提','Самовывоз')}}</button>
          </div>
          <h2>{{t('联系方式','Контактная информация')}}</h2>
          <div class="fields">
            <label>{{t('姓名','Имя')}} *<input v-model.trim="contact.name" maxlength="80" autocomplete="name" :readonly="saved"></label>
            <label>{{t('联系电话','Телефон')}} *<input v-model.trim="contact.phone" maxlength="24" type="tel" autocomplete="tel" placeholder="+7" :readonly="saved"></label>
          </div>
          <template v-if="delivery">
            <h2>{{t('配送地址','Адрес')}}</h2>
            <button class="address-link" aria-haspopup="dialog" @click="openAddress">
              {{selectedAddress ? displayAddress(selectedAddress.address) : t('填写地址','Указать адрес')}} <span aria-hidden="true">›</span>
            </button>
            <label class="quiet"><input type="checkbox" v-model="noIntercom">{{t('请勿按门铃','Не звонить в домофон')}}</label>
          </template>
          <template v-else>
            <h2>{{t('自提门店','Ресторан')}}</h2>
            <p>{{t('圣彼得堡，药剂师河滨路 12 号','Санкт-Петербург, Аптекарская набережная, 12')}}</p>
          </template>
          <h2>{{delivery?t('配送时间','Время доставки'):t('自提时间','Время самовывоза')}}</h2>
          <div class="tiles times">
            <button disabled>{{t('尽快','Как можно быстрее')}}</button>
            <button disabled>{{t('指定时间','Ко времени')}}</button>
          </div>
          <small>{{t('暂不支持预约，时间由餐厅确认。','Выбор времени пока недоступен. Время уточнит ресторан.')}}</small>
          <h2>{{t('支付方式','Оплата')}}</h2>
          <div class="tiles payment">
            <button disabled><svg viewBox="0 0 24 24"><path d="M5 3l15 9-15 9V3zm0 6 6 3-6 3"/></svg>{{t("快速支付","СБП")}}</button>
            <button disabled><b>A</b>{{t('阿尔法支付','Альфа Pay')}}</button>
            <button disabled><svg viewBox="0 0 24 24"><rect x="2" y="5" width="20" height="14" rx="3"/><path d="M2 10h20M6 15h4"/></svg>{{t('在线支付','Картой')}}</button>
            <button disabled><svg viewBox="0 0 24 24"><rect x="2" y="5" width="20" height="14" rx="2"/><circle cx="12" cy="12" r="3"/></svg>{{t('现金','Наличные')}}</button>
          </div>
          <small>{{t('支付功能暂未开放，提交订单不会扣款。','Оплата пока недоступна. При оформлении деньги не списываются.')}}</small>
          <a class="outline back" href="../../index.jsp?cart=1#menu">‹　{{t('返回购物车','Вернуться в корзину')}}</a>
        </fieldset>
        <aside>
          <h2>{{t('您的订单','Ваш заказ')}}</h2>
          <p v-if="cartChanged" role="alert">{{t('购物车已变动，请返回购物车重新确认','Корзина изменилась. Вернитесь в корзину и проверьте заказ.')}}</p>
          <p v-else-if="loadingCart" role="status">{{t('正在读取购物车…','Загрузка корзины…')}}</p>
          <p v-else-if="!items.length && !error">{{t('购物车为空','Корзина пуста')}}</p>
          <div v-for="item in displayItems" :key="item.goodid" class="dish">
            <span>{{lang==='ru' && item.ruName || item.goodname}}</span>
            <small>{{item.buynumber}} {{t('份','шт.')}}</small>
            <strong>{{quote?money(item.total):'—'}}</strong>
          </div>
          <div class="row">
            <span>{{delivery?t('配送费','Доставка'):t('到店自提','Самовывоз')}}</span>
            <span v-if="quote">{{totalKnown?money(quote.deliveryFee):t('待确认','Уточняется')}}</span>
            <span v-else-if="quoteRequest && !quoteIssue" role="status">{{t('计算中…','Расчёт…')}}</span>
            <span v-else>—</span>
          </div>
          <div class="row total" aria-live="polite">
            {{totalKnown?t('合计','Итого'):t('菜品小计','Сумма блюд')}}
            <strong>{{quote?money(totalKnown?quote.total:quote.subtotal):'—'}}</strong>
          </div>
          <p v-if="reconfirm && quote" role="alert">{{t('订单内容或价格已更新，请核对后再次提交。','Заказ или цена изменились. Проверьте данные и подтвердите ещё раз.')}}</p>
          <p v-if="quoteIssue" role="alert">{{message(quoteIssue)}}
            <button type="button" class="address-link" @click="loadQuote">{{t('重新计算','Рассчитать заново')}} ↻</button>
          </p>
          <small v-else-if="delivery && !saved && !loadingAddresses">{{t('请选择配送地址以计算费用','Укажите адрес для расчёта доставки')}}</small>
          <small v-else-if="quote && !totalKnown">{{t('配送费待餐厅确认，未计入小计','Доставка не включена. Стоимость уточнит ресторан.')}}</small>
          <div class="xh-accept" v-if="quote && items.length">
            <input id="order-offer" type="checkbox" autocomplete="off" v-model="offerAccepted" :disabled="submitting" aria-labelledby="offer-label offer-link">
            <div>
              <label id="offer-label" for="order-offer">{{t('我接受','Я принимаю условия')}}</label>
              <a id="offer-link" :href="legalUrl('offer',lang)" target="_blank" rel="noopener">{{t('公开要约','публичной оферты')}}</a>
              <a class="xh-policy" :href="legalUrl('privacy',lang)" target="_blank" rel="noopener">{{t('个人数据处理政策','Политика обработки персональных данных')}}</a>
            </div>
          </div>
          <button class="primary" :disabled="!canSubmit" @click="submitOrder">{{submitting?t('提交中…','Отправка…'):delivery && !saved?t('选择配送地址','Указать адрес'):reconfirm?t('确认更新并提交','Подтвердить заказ'):t('提交订单','Оформить заказ')}}</button>
        </aside>
      </div>
    </template>
  </main>
  <footer><span>© {{t('秀华餐厅','Ресторан Сюхуа')}}</span><a href="tel:+79657898999">+7 (965) 789-89-99</a><a href="../../index.jsp#menu">{{t('菜单','Меню')}}</a>
    <div class="xh-policy-links" data-xh-policy-links></div>
  </footer>
</div>
<script src="../../js/vue.js"></script>
<script src="../../assets/phone.js?v=1"></script>
<script src="../../assets/cart-state.js?v=24"></script>
<script src="../../assets/agreements.js?v=1"></script>
<script src="../../assets/checkout-v13.2.js?v=legal1"></script>
</body>
</html>
