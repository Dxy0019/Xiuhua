<%@ page language="java" contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<%@ page isELIgnored="true" %>
<%
    String initialView = (String) request.getAttribute("xiuhuaAccountView");
    if (!"orders".equals(initialView) && !"addresses".equals(initialView)) initialView = "profile";
%>
<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
  <meta name="theme-color" content="#faf8f3">
  <title>个人中心 / Личный кабинет · 秀华餐厅</title>
  <link rel="stylesheet" href="../../assets/account.css?v=9.0">
</head>
<body>
<div id="xh-account" v-cloak>
  <header class="ac-header">
    <div class="ac-header-inner">
      <a class="ac-brand" href="../../index.jsp">
        <img src="../../assets/site-images/logo.png" alt="秀华餐厅" onerror="this.style.display='none'">
        <span><strong>秀华餐厅</strong><small>XIUHUA RESTAURANT</small></span>
      </a>
      <div class="ac-header-right"><span class="ac-header-caption">个人中心 <i>/</i> Личный кабинет</span><a class="ac-back" href="../../index.jsp">← 返回餐厅 / На главную</a></div>
    </div>
  </header>
  <main class="ac-shell">
    <div class="ac-eyebrow">XIUHUA <span>·</span> YOUR SPACE</div>
    <div class="ac-heading"><div><h1>我的账户</h1><p>Личный кабинет <span>·</span> 管理个人信息、订单和配送地址</p></div><div class="ac-heading-mark">XH <span>—</span> 09</div></div>
    <div class="ac-layout">
      <aside class="ac-sidebar">
        <div class="ac-sidebar-user">
          <div class="ac-avatar-small">{{initials}}</div>
          <div><strong>{{profile.xingming || profile.gerenzhanghao || '欢迎回来'}}</strong><small>欢迎回来 / С возвращением</small></div>
        </div>
        <nav class="ac-nav" aria-label="账户菜单">
          <button type="button" :class="{active:tab==='profile'}" :aria-current="tab==='profile'?'page':null" @click="openTab('profile')"><span class="ac-nav-icon">◎</span><span>个人资料 <small>Профиль</small></span><b>›</b></button>
          <button type="button" :class="{active:tab==='orders'}" :aria-current="tab==='orders'?'page':null" @click="openTab('orders')"><span class="ac-nav-icon">▤</span><span>我的订单 <small>Мои заказы</small></span><b>›</b></button>
          <button type="button" :class="{active:tab==='addresses'}" :aria-current="tab==='addresses'?'page':null" @click="openTab('addresses')"><span class="ac-nav-icon">⌖</span><span>收货地址 <small>Адреса доставки</small></span><b>›</b></button>
          <button type="button" :class="{active:tab==='favorites'}" :aria-current="tab==='favorites'?'page':null" @click="openTab('favorites')"><span class="ac-nav-icon">♡</span><span>我的收藏 <small>Избранное</small></span><b>›</b></button>
        </nav>
        <div class="ac-sidebar-bottom"><button type="button" @click="logout">退出登录 / Выйти <span>↗</span></button><small>© XIUHUA RESTAURANT</small></div>
      </aside>
      <section class="ac-content" aria-live="polite">
        <div v-if="notice" class="ac-notice" :class="noticeType" role="status">{{notice}} <button type="button" @click="notice=''" aria-label="关闭提示">×</button></div>

        <!-- PROFILE: no identity-card/passport field is rendered or sent. -->
        <div v-show="tab==='profile'" class="ac-section">
          <div class="ac-section-top"><div><span class="ac-kicker">01 / PERSONAL DETAILS</span><h2>个人资料 <small>/ Мой профиль</small></h2><p>维护您的基本信息，方便餐厅联系您。</p></div></div>
          <div v-if="loadingProfile" class="ac-loading">正在加载资料 / Загрузка профиля…</div>
          <form v-else @submit.prevent="saveProfile" class="ac-profile-form">
            <div class="ac-profile-intro"><div class="ac-avatar-large"><img v-if="avatarSrc" :src="avatarSrc" alt="头像" @error="avatarSrc=''"/><span v-else>{{initials}}</span></div><div><strong>个人头像 / Фото профиля</strong><p>可选 · JPG / PNG / WEBP，不超过 5 MB</p><label class="ac-upload" for="ac-avatar-file">{{uploading?'上传中…':'更换头像 / Загрузить'}}</label><input id="ac-avatar-file" type="file" accept="image/png,image/jpeg,image/webp" :disabled="uploading" @change="uploadAvatar" hidden></div></div>
            <div class="ac-form-grid">
              <label v-if="!profile.gerenzhanghao.startsWith('otp_test_')" class="ac-field"><span>个人账号 <small>/ Логин</small></span><input :value="profile.gerenzhanghao || ''" readonly class="readonly" autocomplete="username"></label>
              <label class="ac-field"><span>姓名 <small>/ Имя</small></span><input v-model.trim="profile.xingming" maxlength="80" autocomplete="name" placeholder="请输入姓名 / Ваше имя"></label>
              <label class="ac-field"><span>手机号码 <small>/ Телефон</small></span><input v-model.trim="profile.shoujihaoma" :readonly="profile.gerenzhanghao.startsWith('otp_test_')" maxlength="24" autocomplete="tel" type="tel" placeholder="+7 999 123-45-67"></label>
              <label class="ac-field"><span>性别 <small>/ Пол (可选)</small></span><select v-model="profile.xingbie"><option value="">不填写 / Не указывать</option><option value="男">男 / Мужской</option><option value="女">女 / Женский</option></select></label>
              <label class="ac-field"><span>年龄 <small>/ Возраст (可选)</small></span><input v-model="profile.nianling" type="number" min="1" max="120" placeholder="—"></label>
            </div>
            <div class="ac-balance-note"><div><span>历史账户余额 <small>/ Баланс (демо)</small></span><strong>{{profile.money === null || profile.money === undefined ? "—" : profile.money}}</strong></div><p>仅供查看，暂未开通在线充值或余额支付。 / Пополнение и оплата балансом недоступны.</p></div>
            <div v-if="!profile.gerenzhanghao.startsWith('otp_test_')" class="ac-profile-bottom"><div><span>密码安全 / Безопасность</span><p>建议定期更新登录密码</p></div><a class="ac-outline" href="../yonghu/password.jsp">修改密码 / Сменить пароль ↗</a></div>
            <div class="ac-form-actions"><button type="submit" class="ac-primary" :disabled="savingProfile">{{savingProfile?'保存中…':'保存修改 / Сохранить'}} <span>→</span></button></div>
          </form>
        </div>

        <!-- ORDERS: in-page panel; no navigation from profile to orders. -->
        <div v-show="tab==='orders'" class="ac-section">
          <div class="ac-section-top"><div><span class="ac-kicker">02 / ORDER HISTORY</span><h2>我的订单 <small>/ Мои заказы</small></h2><p>查看订单状态、菜品和配送信息。</p></div><button type="button" class="ac-outline" @click="loadOrders">↻ 刷新 / Обновить</button></div>
          <div class="ac-status-tabs" role="tablist" aria-label="订单状态">
            <button v-for="s in orderStatuses" :key="s.value" type="button" role="tab" :aria-selected="orderStatus===s.value" :class="{selected:orderStatus===s.value}" @click="changeStatus(s.value)">{{s.zh}} <small>{{s.ru}}</small></button>
          </div>
          <div v-if="loadingOrders" class="ac-loading">正在加载订单 / Загрузка заказов…</div>
          <div v-else-if="!orderGroups.length" class="ac-empty"><span class="ac-empty-icon">▤</span><strong>这里暂时没有订单</strong><p>Заказов пока нет</p><a class="ac-primary" href="../../index.jsp#menu">去看看菜品 / В меню →</a></div>
          <div v-else class="ac-orders">
            <article v-for="(group,index) in orderGroups" :key="group.key" class="ac-order-card">
              <div class="ac-order-head"><div><small>订单编号 / № заказа</small><strong>{{group.orderid}}</strong><span class="ac-order-date">{{formatDate(group.addtime)}}</span></div><span class="ac-status-pill" :class="statusClass(group.status)">{{statusLabel(group.status)}}</span></div>
              <div class="ac-order-items"><div class="ac-order-item" v-for="item in group.items" :key="item.id"><img :src="dishImage(item)" @error="dishError" alt="" loading="lazy"><div class="ac-item-name"><strong>{{item.goodname || '菜品 / Блюдо'}}</strong><small>{{money(item.price)}} × {{item.buynumber}}</small></div><b>{{money(lineTotal(item))}}</b></div></div>
              <div class="ac-order-footer"><div class="ac-order-address"><span>配送信息 / Адрес</span><p>{{group.address || '—'}}</p></div><div class="ac-order-price"><small>菜品合计 / Сумма блюд</small><strong>{{money(group.subtotal)}}</strong><small v-if="isDelivery(group)">配送费另行确认 / Доставка отдельно</small></div></div>
              <div class="ac-order-action" v-if="group.status==='已发货' && group.isNew"><button class="ac-outline" type="button" @click="confirmOrder(group)" :disabled="confirmingOrder">确认收货 / Подтвердить получение</button></div>
            </article>
          </div>
          <div v-if="orderTotal>orderLimit" class="ac-pager"><button type="button" :disabled="orderPage<=1 || loadingOrders" @click="goOrderPage(orderPage-1)">← 上一页</button><span>{{orderPage}} / {{Math.ceil(orderTotal/orderLimit)}}</span><button type="button" :disabled="orderPage*orderLimit>=orderTotal || loadingOrders" @click="goOrderPage(orderPage+1)">下一页 →</button></div>
          <p class="ac-disclaimer">下单后不会自动扣款。付款及配送费用由餐厅确认。 / Оплата и доставка подтверждаются рестораном.</p>
        </div>

        <!-- ADDRESSES: inline editor, no external maps or navigation. -->
        <div v-show="tab==='addresses'" class="ac-section">
          <div class="ac-section-top"><div><span class="ac-kicker">03 / DELIVERY ADDRESSES</span><h2>收货地址 <small>/ Адреса доставки</small></h2><p>保存常用地址，下次下单时直接选择。</p></div><button type="button" class="ac-primary" @click="newAddress">＋ 新增地址 <span>/ Добавить</span></button></div>
          <div v-if="loadingAddresses" class="ac-loading">正在加载地址 / Загрузка адресов…</div>
          <div v-else-if="!addresses.length && !addressEditing" class="ac-empty"><span class="ac-empty-icon">⌖</span><strong>还没有保存收货地址</strong><p>Добавьте первый адрес доставки</p><button type="button" class="ac-primary" @click="newAddress">＋ 添加地址</button></div>
          <div v-else-if="!addressEditing" class="ac-address-grid"><article v-for="address in addresses" :key="address.id" class="ac-address-card"><div class="ac-address-top"><strong>{{address.name}}</strong><span v-if="address.isdefault==='是'" class="ac-default">默认 / Основной</span></div><div class="ac-address-phone">{{address.phone}}</div><p>{{address.address}}</p><div class="ac-address-actions"><button type="button" @click="editAddress(address)">编辑 / Изменить</button><button type="button" class="danger" @click="deleteAddress(address)">删除 / Удалить</button><button v-if="address.isdefault!=='是'" type="button" @click="makeDefault(address)">设为默认 / Основной</button></div></article></div>
          <form v-if="addressEditing" class="ac-address-editor" @submit.prevent="saveAddress"><div class="ac-editor-heading"><h3>{{addressForm.id?'编辑收货地址 / Изменить адрес':'新增收货地址 / Новый адрес'}}</h3><button type="button" @click="cancelAddress">× 取消 / Отмена</button></div><div class="ac-form-grid"><label class="ac-field"><span>收货人姓名 / Имя <em>*</em></span><input v-model.trim="addressForm.name" maxlength="80" required autocomplete="name" placeholder="例如：Александр"></label><label class="ac-field"><span>俄罗斯手机号 / Телефон <em>*</em></span><input v-model.trim="addressForm.phone" maxlength="24" required type="tel" autocomplete="tel" placeholder="+7 999 123-45-67"></label><label class="ac-field full"><span>街道、门牌号 / Улица, дом <em>*</em></span><input v-model.trim="addressForm.street" maxlength="170" required placeholder="Санкт-Петербург, Невский проспект, д. 28"></label><label class="ac-field"><span>公寓 / Квартира</span><input v-model.trim="addressForm.apartment" maxlength="15" placeholder="25"></label><label class="ac-field"><span>楼层 / Этаж</span><input v-model.trim="addressForm.floor" maxlength="10" placeholder="4"></label><label class="ac-field"><span>单元 / Подъезд</span><input v-model.trim="addressForm.entrance" maxlength="10" placeholder="2"></label><label class="ac-field"><span>门禁 / Домофон</span><input v-model.trim="addressForm.intercom" maxlength="15" placeholder="25К"></label><label class="ac-field full"><span>配送备注 / Комментарий</span><textarea v-model.trim="addressForm.note" maxlength="80" rows="2" placeholder="例如：请不要按门铃 / Не звонить в дверь"></textarea></label></div><label class="ac-checkbox"><input type="checkbox" v-model="addressForm.isDefault">设为默认地址 / Сделать основным</label><div class="ac-form-actions"><button class="ac-primary" type="submit" :disabled="savingAddress">{{savingAddress?'保存中…':'保存地址 / Сохранить'}} <span>→</span></button><button class="ac-outline" type="button" @click="cancelAddress">取消 / Отмена</button></div><p class="ac-disclaimer">当前不接入 Yandex Maps，请填写完整地址。 / Пока без Яндекс Карт.</p></form>
        </div>

        <div v-show="tab==='favorites'" class="ac-section">
          <div class="ac-section-top"><div><span class="ac-kicker">04 / SAVED DISHES</span><h2>我的收藏 <small>/ Избранное</small></h2><p>您收藏的菜品和美食。</p></div></div>
          <div v-if="loadingFavorites" class="ac-loading">正在加载收藏 / Загрузка избранного…</div><div v-else-if="!favorites.length" class="ac-empty"><span class="ac-empty-icon">♡</span><strong>还没有收藏的菜品</strong><p>Избранного пока нет</p><a class="ac-primary" href="../../index.jsp#menu">浏览菜单 / В меню →</a></div><div v-else class="ac-favorites"><a v-for="fav in favorites" :key="fav.id" :href="favoriteUrl(fav)" class="ac-favorite"><img :src="dishImage(fav)" @error="dishError" alt=""><strong>{{fav.name}}</strong><span>查看菜品 ↗</span></a></div>
        </div>
      </section>
    </div>
  </main>
  <footer class="ac-footer">© XIUHUA RESTAURANT <span>·</span> 用心做好每一道菜</footer>
</div>
<script>window.XIUHUA_ACCOUNT_INITIAL_VIEW = '<%= initialView %>';</script>
<script src="../../js/vue.js"></script>
<script src="../../assets/cart-images.js?v=1"></script>
<script src="../../assets/account.js?v=11.0"></script>
</body>
</html>
