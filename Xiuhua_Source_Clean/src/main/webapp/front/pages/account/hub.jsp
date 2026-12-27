<%@ page language="java" contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<%@ page isELIgnored="true" %>
<%
    String initialView = (String) request.getAttribute("xiuhuaAccountView");
    if (!"orders".equals(initialView) && !"addresses".equals(initialView)) initialView = "profile";
%>
<!doctype html>
<html lang="ru">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Xiuhua</title>
<link rel="stylesheet" href="../../assets/agreements.css?v=1">
<link rel="stylesheet" href="../../assets/account.css?v=20261227c">
<script src="../../assets/customer-session.js?v=24"></script>
  <%@ include file="/WEB-INF/storefront/privacy-head.jspf" %>
  <script src="../../assets/locale.js?v=25"></script>
</head>
<body>
<div id="xh-account" v-cloak @click="languages=false" @keydown.esc="languages=false">
<header><div class="wrap bar">
<a class="brand" href="../../index.jsp"><img src="../../assets/site-images/logo.png" alt=""><b>{{t('秀华餐厅','Ресторан Сюхуа')}}</b></a>
<div class="language" @click.stop @focusout="if (!$event.currentTarget.contains($event.relatedTarget)) languages=false">
<button class="switch" @click="languages=!languages" :aria-expanded="String(languages)">
<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><ellipse cx="12" cy="12" rx="4.5" ry="10"/><path d="M2 12h20M4 6.5Q12 10 20 6.5M4 17.5Q12 14 20 17.5"/></svg>{{t('语言','Язык')}}</button>
<div v-show="languages" class="choices"><button v-for="l in ['ru','zh']" :key="l" :class="{active:l===lang}" @click="setLang(l)">{{l==='ru'?'Русский':'中文'}} {{l===lang?'✓':''}}</button></div>
</div>
<a class="heart" href="?view=favorites" :aria-label="titles.favorites"><svg viewBox="0 0 24 24"><path d="M12 21C-8 7 7-2 12 7c5-9 20 0 0 14Z"/></svg></a>
<a class="cart" href="../../index.jsp?cart=1#menu" :aria-label="t('购物车','Корзина')"><svg viewBox="0 0 24 24"><path d="M2 3h3l3 12h11l3-8H6"/><circle cx="9" cy="20" r="1"/><circle cx="18" cy="20" r="1"/></svg><span>{{t('购物车','Корзина')}}</span></a>
</div></header>
<main class="wrap">
<nav class="crumb"><a href="../../index.jsp">{{t('首页','Главная')}}</a>  ›  {{titles[tab]}}</nav>
<div class="layout">
<aside><nav><button v-for="(label,key) in titles" :key="key" :aria-current="tab===key?'page':null" @click="openTab(key)">{{label}}</button></nav></aside>
<section class="content">
<h1>{{titles[tab]}}</h1>
<div v-if="notice" class="ac-notice" role="status">{{localMessage(notice)}} <button @click="notice=''" :aria-label="t('关闭','Закрыть')">×</button></div>
<div v-if="tab==='privacy'" class="xh-privacy">
  <p>{{t('以下两项授权均为自愿，可随时撤回。关闭后仍可使用账户和下单。','Оба согласия добровольны. Их можно отозвать в любой момент. Заказывать и пользоваться аккаунтом можно без них.')}}</p>
  <a :href="legalUrl('privacy',lang)" target="_blank" rel="noopener">{{t('个人数据处理政策','Политика обработки персональных данных')}}</a>
  <section :aria-busy="String(preferenceBusy)">
    <h2>{{t('优惠与活动','Акции и предложения')}}</h2>
    <template v-if="preferences">
      <label>
        <input id="consent" type="checkbox" :checked="preferences.consent" :disabled="preferenceBusy" @change="updatePreferences('consent',$event.target.checked)">
        <span>{{t('我同意餐厅为推送优惠处理我的联系方式。','Я согласен на обработку моих контактных данных для рассылки предложений ресторана.')}}</span>
      </label>
      <label>
        <input id="marketing" type="checkbox" :checked="preferences.marketing" :disabled="preferenceBusy" @change="updatePreferences('marketing',$event.target.checked)">
        <span>{{t('我同意接收餐厅的广告及优惠通知。','Я согласен получать рекламу и сообщения об акциях ресторана.')}}</span>
      </label>
      <p>{{t('每次选择自动保存。仅在两项均开启时允许发送推广信息。本地预览不会发送。','Выбор сохраняется сразу. Для рассылки нужны оба согласия. В тестовой версии сообщения не отправляются.')}}</p>
    </template>
    <a :href="legalUrl('consent',lang)" target="_blank" rel="noopener">{{t('阅读授权与撤回说明','Условия согласий и их отзыва')}}</a>
    <div role="status" aria-live="polite">
      <span v-if="preferenceBusy">{{t('正在同步…','Обновляем…')}}</span>
      <span v-else-if="preferenceSaved">{{t('设置已保存','Настройки сохранены')}}</span>
      <template v-else-if="preferenceError">
        {{t('无法确认设置，请重试或重新登录。','Не удалось проверить настройки. Повторите попытку или войдите снова.')}}
        <button class="xh-settings" @click="updatePreferences()">{{t('重试','Повторить')}}</button>
        <a href="../login/login.jsp">{{t('登录','Войти')}}</a>
      </template>
    </div>
  </section>
  <section>
    <h2>{{t('此浏览器','Этот браузер')}}</h2>
    <button type="button" class="xh-settings" data-cookie-settings>{{t('Cookie 设置','Настройки cookie')}}</button>
  </section>
</div>
        <!-- PROFILE: no identity-card/passport field is rendered or sent. -->
        <div v-show="tab==='profile'" class="ac-section">

          <div v-if="loadingProfile" class="ac-loading">{{t('正在加载资料','Загрузка профиля…')}}</div>
          <form v-else @submit.prevent="saveProfile" class="ac-profile-form">
            <div class="ac-profile-intro"><div class="ac-avatar-large"><img v-if="avatarSrc" :src="avatarSrc" :alt="t('头像','Фото')" @error="avatarSrc=''"/><span v-else>{{initials}}</span></div><div><strong>{{t('个人头像','Фото профиля')}}</strong><p>JPG, PNG, WEBP ≤ 5 MB</p><label class="ac-upload" for="ac-avatar-file">{{uploading?t('上传中…','Загрузка…'):t('更换头像','Загрузить')}}</label><input id="ac-avatar-file" type="file" accept="image/png,image/jpeg,image/webp" :disabled="uploading || savingProfile" @change="uploadAvatar" hidden></div></div>
            <div class="ac-form-grid">
              <label v-if="!profile.gerenzhanghao.startsWith('otp_test_')" class="ac-field"><span>{{t('个人账号','Логин')}}</span><input :value="profile.gerenzhanghao || ''" readonly class="readonly" autocomplete="username"></label>
              <label class="ac-field"><span>{{t('姓名','Имя')}}</span><input v-model.trim="profile.xingming" maxlength="80" autocomplete="name" :placeholder="t('请输入姓名','Ваше имя')"></label>
              <label class="ac-field"><span>{{t('手机号码','Телефон')}}</span><input required v-model.trim="profile.shoujihaoma" :readonly="profile.gerenzhanghao.startsWith('otp_test_')" maxlength="24" autocomplete="tel" type="tel" placeholder="+7 999 123-45-67"></label>
              <label class="ac-field"><span>{{t('性别','Пол')}}</span><select v-model="profile.xingbie"><option value="">{{t('不填写','Не указывать')}}</option><option value="男">{{t('男','Мужской')}}</option><option value="女">{{t('女','Женский')}}</option></select></label>
              <label class="ac-field"><span>{{t('年龄','Возраст')}}</span><input v-model="profile.nianling" type="number" min="1" max="120" placeholder="—"></label>
            </div>
            <div class="ac-balance-note"><div><span>{{t('历史账户余额','Баланс (демо)')}}</span><strong>{{profile.money === null || profile.money === undefined ? "—" : profile.money}}</strong></div><p>{{t('仅供查看，暂未开通在线充值或余额支付。','Пополнение и оплата балансом недоступны.')}}</p></div>
            <div v-if="!profile.gerenzhanghao.startsWith('otp_test_')" class="ac-profile-bottom"><div><span>{{t('密码安全','Безопасность')}}</span><p>{{t('建议定期更新登录密码','Регулярно обновляйте пароль')}}</p></div><a class="ac-outline" href="../yonghu/password.jsp">{{t('修改密码','Сменить пароль ↗')}}</a></div>
            <div class="ac-form-actions"><button type="submit" class="ac-primary"  :disabled="savingProfile || uploading">{{savingProfile?t('保存中…','Сохранение…'):t('保存修改','Сохранить')}} <span>→</span></button></div>
          </form>
        </div>


<section v-show="tab==='loyalty'">
<div v-if="loadingLoyalty" class="ac-loading" role="status">{{t('正在读取积分…','Загрузка бонусов…')}}</div>
<div v-else-if="loyaltyError" class="ac-notice" role="alert">
  {{t('暂时无法读取积分','Не удалось загрузить бонусы')}}
  <button @click="loadLoyalty">{{t('重试','Повторить')}}</button>
</div>
<template v-else>
<div class="club">
<div v-if="loyalty" class="progress">
  <div><b>{{levels[loyalty.level].name}}</b><br>
    <span v-if="loyalty.next===null">{{t('已达到最高等级','Вы достигли высшего уровня')}}</span>
    <span v-else>{{t('距离下一级还需消费','До следующего уровня')}} {{money(loyalty.remaining)}}</span>
  </div>
  <progress :max="loyalty.next || 1" :value="loyalty.next===null ? 1 : loyalty.spend" :aria-label="titles.loyalty"></progress>
</div>
<div v-else class="progress">{{t('积分规则预览 · 尚未启用','Предварительные условия · Программа ещё не запущена')}}</div>
<div class="carousel">
<button @click="slide(-1)" :aria-label="t('上一级','Назад')">‹</button>
<div class="tiers" ref="tiers">
<article v-for="(level,i) in levels" :key="i" :aria-current="loyalty && loyalty.level===i ? 'true' : null">
<h3>{{level.name}}</h3>
<small>{{i?t('累计消费','Заказы от')+' '+level.limit+' ₽':t('基础等级','Базовый уровень')}} {{loyalty && loyalty.level===i?'✓':''}}</small>
<div><b>{{level.delivery}}%</b>{{t('外送返积分','Бонусы за доставку')}}</div>
<div v-if="!loyalty"><b>{{level.restaurant}}%</b>{{t('到店返积分','Бонусы в ресторане')}}</div>
</article>
</div>
<button @click="slide(1)" :aria-label="t('下一级','Далее')">›</button>
</div></div>
<div v-if="loyalty" class="benefits">
  <div class="membership"><img src="../../assets/site-images/logo.png" alt=""><b>{{loyalty.points}} {{t('积分','Б')}}</b>{{t('当前积分','Баланс бонусов')}}</div>
  <div><h3>{{t('累计消费','Сумма заказов')}}</h3>{{money(loyalty.spend)}}</div>
</div>
</template>
</section>
        <div v-show="tab==='orders'" class="ac-section">
          <button type="button" class="ac-outline" @click="loadOrders">{{t('↻ 刷新','↻ Обновить')}}</button>
          <div class="ac-status-tabs" role="tablist" :aria-label="t('订单状态','Статус заказа')">
            <button v-for="s in orderStatuses" :key="s.value" type="button" role="tab" :aria-selected="orderStatus===s.value" :class="{selected:orderStatus===s.value}" @click="changeStatus(s.value)">{{s[lang]}}</button>
          </div>
          <div v-if="loadingOrders" class="ac-loading">{{t('正在加载订单','Загрузка заказов…')}}</div>
          <div v-else-if="!orderGroups.length" class="ac-empty"><svg class="art" viewBox="0 0 300 145" aria-hidden="true">
<ellipse cx="143" cy="86" rx="96" ry="42"/><ellipse cx="143" cy="86" rx="83" ry="33"/>
<g v-for="x in [0,1,2]" :key="x" :transform="'translate('+(79+x*40)+' '+(x===1?61:75)+')'">
<path d="M0 22Q20 -18 40 22Q21 39 0 22ZM3 20Q11 20 14 10L18 17L22 7L26 16L30 12L37 22"/></g>
<path d="M120 45q-9-8 0-17t0-17M140 37q-7-8 2-17M158 44q-8-7 0-15t0-16M221 126L258 23l4 2-41 101M228 129l44-99 4 2-48 97"/>
<path stroke="#953537" d="M55 49C21 29 50 16 55 31C60 16 89 29 55 49Z"/></svg><strong>{{t('这里暂时没有订单','Заказов пока нет')}}</strong><a class="ac-primary" href="../../index.jsp#menu">{{t('去看看菜品','В меню →')}}</a></div>
          <div v-else class="ac-orders">
            <article v-for="(group,index) in orderGroups" :key="group.key" class="ac-order-card">
              <div class="ac-order-head"><div><small>{{t('订单编号','№ заказа')}}</small><strong>{{group.orderid}}</strong><span class="ac-order-date">{{formatDate(group.addtime)}}</span></div><span class="ac-status-pill" :class="statusClass(group.status)">{{statusLabel(group.status)}}</span></div>
              <small>{{paymentLabel(group)}}</small>
              <div class="ac-order-items"><div class="ac-order-item" v-for="item in group.items" :key="item.id"><img :src="dishImage(item)" @error="dishError" alt="" loading="lazy"><div class="ac-item-name"><strong>{{dishName(item) || t('菜品','Блюдо')}}</strong><small>{{money(item.price)}} × {{item.buynumber}}</small></div><b>{{money(lineTotal(item))}}</b></div></div>
              <div class="ac-order-footer"><div class="ac-order-address"><span>{{t('配送信息','Адрес')}}</span><p>{{orderAddress(group.address) || '—'}}</p></div><div class="ac-order-price"><small>{{t('菜品合计','Сумма блюд')}}</small><strong>{{money(group.subtotal)}}</strong><small v-if="isDelivery(group)">{{group.deliveryFee==null ? t('配送费另行确认','Доставка отдельно') : t('配送费','Доставка')+' '+money(group.deliveryFee)}}</small></div></div>
              <div class="ac-order-action" v-if="group.canCancel && group.status==='未支付'"><button class="ac-outline" type="button" @click="cancelOrder(group)" :disabled="confirmingOrder">{{t('取消整笔订单','Отменить заказ')}}</button></div>
            </article>
          </div>
          <div v-if="orderTotal>orderLimit" class="ac-pager"><button type="button" :disabled="orderPage<=1 || loadingOrders" @click="goOrderPage(orderPage-1)">{{t('← 上一页','← Назад')}}</button><span>{{orderPage}} / {{Math.ceil(orderTotal/orderLimit)}}</span><button type="button" :disabled="orderPage*orderLimit>=orderTotal || loadingOrders" @click="goOrderPage(orderPage+1)">{{t('下一页 →','Далее →')}}</button></div>
          <p class="ac-disclaimer">{{t('下单后不会自动扣款。付款及配送费用由餐厅确认。','Оплата и доставка подтверждаются рестораном.')}}</p>
        </div>

        <!-- ADDRESSES: inline editor, no external maps or navigation. -->
        <div v-show="tab==='addresses'" class="ac-section">
          <button type="button" class="ac-outline" v-if="!addressEditing && addresses.length" @click="newAddress">{{t('＋ 添加地址','＋ Добавить адрес')}}</button>
          <div v-if="loadingAddresses" class="ac-loading">{{t('正在加载地址','Загрузка адресов…')}}</div>
          <div v-else-if="!addresses.length && !addressEditing" class="ac-empty"><span class="ac-empty-icon">⌖</span><strong>{{t('还没有保存收货地址','Добавьте первый адрес доставки')}}</strong><button type="button" class="ac-primary" @click="newAddress">{{t('＋ 添加地址','＋ Добавить адрес')}}</button></div>
          <div v-else-if="!addressEditing" class="ac-address-grid"><article v-for="address in addresses" :key="address.id" class="ac-address-card"><div class="ac-address-top"><strong>{{address.name}}</strong><span v-if="address.isdefault==='是'" class="ac-default">{{t('默认','Основной')}}</span></div><div class="ac-address-phone">{{address.phone}}</div><p>{{displayAddress(address.address)}}</p><div class="ac-address-actions"><button type="button" @click="editAddress(address)">{{t('编辑','Изменить')}}</button><button type="button" class="danger" @click="deleteAddress(address)">{{t('删除','Удалить')}}</button><button v-if="address.isdefault!=='是'" type="button" @click="makeDefault(address)">{{t('设为默认','Основной')}}</button></div></article></div>
          <form v-if="addressEditing" class="ac-address-editor" @submit.prevent="saveAddress"><div class="ac-editor-heading"><h3>{{addressForm.id?t('编辑收货地址','Изменить адрес'):t('新增收货地址','Новый адрес')}}</h3><button type="button" @click="cancelAddress">{{t('× 取消','Отмена')}}</button></div><div class="ac-form-grid"><label class="ac-field"><span>{{t('收货人姓名','Имя')}}<em>*</em></span><input v-model.trim="addressForm.name" maxlength="80" required autocomplete="name" placeholder="—"></label><label class="ac-field"><span>{{t('俄罗斯手机号','Телефон')}}<em>*</em></span><input v-model.trim="addressForm.phone" maxlength="24" required type="tel" autocomplete="tel" placeholder="+7 999 123-45-67"></label><label class="ac-field full"><span>{{t('街道、门牌号','Улица, дом')}}<em>*</em></span><input v-model.trim="addressForm.street" maxlength="170" required placeholder="—"></label><label class="ac-field"><span>{{t('公寓','Квартира')}}</span><input v-model.trim="addressForm.apartment" maxlength="15" placeholder="25"></label><label class="ac-field"><span>{{t('楼层','Этаж')}}</span><input v-model.trim="addressForm.floor" maxlength="10" placeholder="4"></label><label class="ac-field"><span>{{t('单元','Подъезд')}}</span><input v-model.trim="addressForm.entrance" maxlength="10" placeholder="2"></label><label class="ac-field"><span>{{t('门禁','Домофон')}}</span><input v-model.trim="addressForm.intercom" maxlength="15" placeholder="25К"></label><label class="ac-field full"><span>{{t('配送备注','Комментарий')}}</span><textarea v-model.trim="addressForm.note" maxlength="80" rows="2" :placeholder="t('例如：请不要按门铃','Не звонить в дверь')"></textarea></label></div><label class="ac-checkbox"><input type="checkbox" v-model="addressForm.isDefault">{{t('设为默认地址','Сделать основным')}}</label><div class="ac-form-actions"><button class="ac-primary" type="submit" :disabled="savingAddress">{{savingAddress?t('保存中…','Сохранение…'):t('保存地址','Сохранить')}} <span>→</span></button><button class="ac-outline" type="button" @click="cancelAddress">{{t('取消','Отмена')}}</button></div><p class="ac-disclaimer">{{t('当前不接入 Yandex Maps，请填写完整地址。','Пока без Яндекс Карт.')}}</p></form>
        </div>

        <div v-show="tab==='favorites'" class="ac-section">

          <div v-if="loadingFavorites" class="ac-loading">{{t('正在加载收藏','Загрузка избранного…')}}</div><div v-else-if="!favorites.length" class="ac-empty"><svg class="art" viewBox="0 0 300 145" aria-hidden="true">
<ellipse cx="143" cy="86" rx="96" ry="42"/><ellipse cx="143" cy="86" rx="83" ry="33"/>
<g v-for="x in [0,1,2]" :key="x" :transform="'translate('+(79+x*40)+' '+(x===1?61:75)+')'">
<path d="M0 22Q20 -18 40 22Q21 39 0 22ZM3 20Q11 20 14 10L18 17L22 7L26 16L30 12L37 22"/></g>
<path d="M120 45q-9-8 0-17t0-17M140 37q-7-8 2-17M158 44q-8-7 0-15t0-16M221 126L258 23l4 2-41 101M228 129l44-99 4 2-48 97"/>
<path stroke="#953537" d="M55 49C21 29 50 16 55 31C60 16 89 29 55 49Z"/></svg><strong>{{t('还没有收藏的菜品','Избранного пока нет')}}</strong><a class="ac-primary" href="../../index.jsp#menu">{{t('浏览菜单','В меню →')}}</a></div><div v-else class="ac-favorites"><article v-for="fav in favorites" :key="fav.id" class="ac-favorite"><a :href="favoriteUrl(fav)"><img :src="dishImage(fav)" @error="dishError" alt=""><strong>{{dishName(fav)}}</strong><span>{{t('查看菜品 ↗','К блюду ↗')}}</span></a><button type="button" class="ac-remove-favorite" @click="removeFavorite(fav)" :aria-label="t('取消收藏','Убрать из избранного')+' '+dishName(fav)">♥</button></article></div>
        </div>
      </section>
    </div>
  </main>
  <footer class="wrap"><button @click="logout">↗ {{t('退出登录','Выйти')}}</button><span>© Xiuhua Restaurant</span>
    <div class="xh-policy-links" data-xh-policy-links></div>
  </footer>
</div>
<script>window.XIUHUA_ACCOUNT_INITIAL_VIEW = '<%= initialView %>';</script>
<script src="../../js/vue.js"></script>
<script src="../../assets/cart-images.js?v=27"></script>
<script src="../../assets/phone.js?v=1"></script>
<script src="../../assets/favorites.js?v=24"></script>
<script src="../../assets/agreements.js?v=1"></script>
<script src="../../assets/account.js?v=26"></script>
</body>
</html>
