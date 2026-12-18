(function () {
  'use strict';
  var root = new URL('../../../', window.location.href);
  var params = new URLSearchParams(window.location.search);
  // The original seating/points flows are kept separately to avoid changing their behavior.
  if (params.get('seat') === '1' || params.get('type') === '2') {
    window.location.replace('confirm-legacy.jsp' + window.location.search);
    return;
  }
  function api(path, options) {
    var opts = options || {};
    opts.cache = 'no-store';
    opts.headers = Object.assign({'Accept':'application/json'}, opts.headers || {});
    var token = localStorage.getItem('Token');
    if (token && token !== 'null') opts.headers.Token = token;
    return fetch(new URL(path, root), opts).then(function (response) {
      if (!response.ok) throw new Error('HTTP ' + response.status);
      return response.json();
    }).then(function (payload) {
      if (payload.code !== 0) {
        var err = new Error(payload.msg || '请求失败 / Ошибка запроса');
        err.code = payload.code;
        throw err;
      }
      return payload.data;
    });
  }
  function post(path, body) {
    return api(path, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body)});
  }
  function newId() {
    if (window.crypto && window.crypto.randomUUID) return window.crypto.randomUUID();
    // For older browsers use a random UUID-like request token; server verifies uniqueness.
    var s = 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx';
    return s.replace(/[xy]/g, function (c) {
      var n = Math.floor(Math.random() * 16);
      return (c === 'x' ? n : (n & 3 | 8)).toString(16);
    });
  }
  function freshAddress() {
    return {name:'',phone:'',street:'',apartment:'',floor:'',entrance:'',intercom:'',note:'',isDefault:false};
  }
  function validPhone(phone) { return /^(?:7|8)\d{10}$/.test(String(phone || '').replace(/\D/g, '')); }
  function validateAddress(form) {
    if (!form.name || !form.name.trim()) return '请填写收货人姓名 / Укажите имя получателя';
    if (!validPhone(form.phone)) return '请输入有效的俄罗斯手机号，例如 +7 999 123-45-67';
    if (!form.street || !form.street.trim()) return '请填写街道和门牌号 / Укажите улицу и дом';
    if (form.name.length > 80) return '姓名太长 / Слишком длинное имя';
    return '';
  }
  function combinedAddress(form) {
    var parts = [form.street.trim()];
    if (form.apartment) parts.push('кв. ' + form.apartment.trim());
    if (form.floor) parts.push('этаж ' + form.floor.trim());
    if (form.entrance) parts.push('подъезд ' + form.entrance.trim());
    if (form.intercom) parts.push('домофон ' + form.intercom.trim());
    if (form.note) parts.push('Комментарий: ' + form.note.trim());
    return parts.join(', ');
  }
  function getCart() {
    try {
      var list = JSON.parse(localStorage.getItem('orderGoods') || '[]');
      if (!Array.isArray(list)) return [];
      return list.filter(function (item) { return item && item.goodid && Number(item.buynumber) > 0; }).map(function (item) {
        return {id:item.id || null, tablename:item.tablename, goodid:item.goodid,
          goodname:item.goodname || '', picture:item.picture || '', buynumber:Math.floor(Number(item.buynumber)),
          price:Number(item.price) || 0};
      });
    } catch (e) { return []; }
  }
  var initialItems = getCart();
  var returnOrder = params.get('paymentReturn')==='1' ? params.get('orderId') : null;
  function validOrder(id) { return /^XH[0-9a-f]{32}01$/i.test(String(id || '')); }
  function paymentLabel(state) {
    var labels={succeeded:'模拟支付成功 / Тестовая оплата успешна',pending:'支付未完成 / Ожидание оплаты',canceled:'支付已取消，可以重试 / Платёж отменён',creating:'正在创建付款 / Создание платежа',waiting_for_capture:'等待确认 / Ожидание подтверждения',not_started:'尚未创建付款 / Платёж не создан'};
    return labels[state] || '支付状态未知，请重新查询 / Неизвестный статус';
  }
  new Vue({
    el:'#app',
    data:function () {
      return {mode:'delivery',addresses:[],selectedAddressId:null,showAddressForm:false,editingId:null,
        addressForm:freshAddress(),pickup:{name:'',phone:''},items:initialItems,
        loadingAddresses:true,loadingPrices:true,priceReady:false,savingAddress:false,submitting:false,error:'',success:null,
        requestId:newId(),paymentReturn:validOrder(returnOrder),paymentBusy:false,
        paymentState:'not_started',paymentMessage:'',paymentError:''};
    },
    computed:{
      validPaymentOrder:function () { return this.success && validOrder(this.success.orderId); },
      selectedAddress:function () {
        var id = this.selectedAddressId;
        return this.addresses.find(function (a) { return a.id === id; }) || null;
      },
      totalCount:function () { return this.items.reduce(function (n,i) { return n + Number(i.buynumber); }, 0); },
      subtotal:function () { return Math.round(this.items.reduce(function (n,i) { return n + Number(i.price)*Number(i.buynumber); }, 0)*100)/100; }
    },
    methods:{
      refreshTestPayment:async function () {
        if (this.paymentBusy || !this.validPaymentOrder) return;
        this.paymentBusy=true;this.paymentMessage='正在查询支付状态 / Проверка оплаты…';
        try {
          var result=await api('payments/yookassa/status?orderId='+encodeURIComponent(this.success.orderId));
          this.paymentState=result.status;this.paymentMessage=paymentLabel(result.status);
        } catch(e) {this.paymentMessage=e.message || '支付查询失败 / Ошибка проверки';}
        finally {this.paymentBusy=false;}
      },
      startTestPayment:async function () {
        if (this.paymentBusy || !this.validPaymentOrder || this.paymentState==='succeeded') return;
        if (!localStorage.getItem('Token') || localStorage.getItem('Token')==='null') {this.paymentMessage='请先登录顾客账号 / Авторизуйтесь';return;}
        this.paymentBusy=true;this.paymentMessage='正在跳转测试支付，请稍候 / Переход к тестовой оплате…';
        try {
          var result=await post('payments/yookassa/create',{orderId:this.success.orderId});
          this.paymentState=result.status;
          if (result.status==='succeeded') {this.paymentMessage=paymentLabel(result.status);return;}
          if (!result.confirmationUrl || !/^https:\/\//i.test(result.confirmationUrl)) throw new Error('支付平台没有返回有效付款链接 / Нет ссылки на оплату');
          window.location.assign(result.confirmationUrl);
        } catch(e) {this.paymentMessage=(e.message || '创建支付失败 / Ошибка оплаты')+' — 订单已保存，请点击付款按钮重试 / Заказ сохранён, повторите оплату';}
        finally {this.paymentBusy=false;}
      },
      money:function (n) {
        var value = Number(n);
        return Number.isFinite(value) ? value.toLocaleString('ru-RU',{minimumFractionDigits:2,maximumFractionDigits:2})+' ₽' : '—';
      },
      photo:function (item) {
        return window.XiuhuaImages ? (window.XiuhuaImages.resolve(item.picture,root) || window.XiuhuaImages.fallback(root)) : '';
      },
      photoError:function (event) {
        var fallback = window.XiuhuaImages && window.XiuhuaImages.fallback(root);
        if (fallback && event.target.src !== fallback) event.target.src = fallback;
        else {event.target.onerror=null;event.target.style.visibility='hidden';}
      },
      fail:function (message) {this.error=message;window.scrollTo({top:0,behavior:'smooth'});},
      chooseAddress:function (address) {this.selectedAddressId=address.id;this.showAddressForm=false;this.editingId=null;this.error='';},
      startNew:function () {
        this.addressForm=freshAddress();
        this.addressForm.name=this.pickup.name;
        this.addressForm.phone=this.pickup.phone;
        this.addressForm.isDefault=this.addresses.length===0;
        this.editingId=null;this.showAddressForm=true;this.error='';
      },
      editAddress:function (address) {
        this.editingId=address.id;
        this.addressForm={name:address.name,phone:address.phone,street:address.address,
          apartment:'',floor:'',entrance:'',intercom:'',note:'',isDefault:address.isdefault==='是'};
        this.showAddressForm=true;this.error='';
      },
      cancelAddressForm:function () {this.showAddressForm=false;this.editingId=null;this.error='';},
      loadAddresses:async function () {
        this.loadingAddresses=true;
        try {
          var all=[],page=1;
          while (page<=20) {
            var result=await api('address/list?page='+page+'&limit=100');
            var chunk=result && Array.isArray(result.list) ? result.list : [];
            all.push.apply(all,chunk);
            if (chunk.length<100) break;
            page++;
          }
          this.addresses=all;
          var selected=all.find(function (a) {return a.isdefault==='是';}) || all[0];
          if (selected) this.selectedAddressId=selected.id;
          else this.startNew();
        } catch (e) {
          this.error='无法加载收货地址，请确认已登录 / Не удалось загрузить адреса';
          console.error('Address list error',e);
          this.showAddressForm=true;
        } finally {this.loadingAddresses=false;}
      },
      saveAddress:async function () {
        if (this.savingAddress) return false;
        var issue=validateAddress(this.addressForm);
        if (issue) {this.fail(issue);return false;}
        var combined=combinedAddress(this.addressForm);
        if (combined.length>200) {this.fail('地址超过200字，请缩短备注 / Адрес слишком длинный');return false;}
        this.savingAddress=true;this.error='';
        try {
          var payload={name:this.addressForm.name.trim(),phone:this.addressForm.phone.trim(),address:combined,
            isdefault:this.addressForm.isDefault?'是':'否'};
          if (this.editingId) payload.id=this.editingId;
          var result=await post(this.editingId?'address/update':'address/add',payload);
          var savedId=this.editingId || (result && result.id);
          await this.loadAddresses();
          var match=this.addresses.find(function (a) {return String(a.id)===String(savedId);});
          if (match) this.chooseAddress(match);
          else if (this.addresses.length) this.chooseAddress(this.addresses[this.addresses.length-1]);
          return true;
        } catch (e) {this.fail(e.message || '保存地址失败 / Ошибка сохранения');return false;}
        finally {this.savingAddress=false;}
      },
      removeAddress:async function (address) {
        if (!window.confirm('确认删除此地址？ / Удалить этот адрес?')) return;
        try {
          await post('address/delete',[address.id]);
          this.selectedAddressId=null;
          await this.loadAddresses();
        } catch (e) {this.fail(e.message || '删除失败 / Ошибка удаления');}
      },
      loadPrices:async function () {
        this.loadingPrices=true;this.priceReady=false;
        try {
          for (var i=0;i<this.items.length;i++) {
            var item=this.items[i];
            if (item.tablename!=='xiaochixinxi') throw new Error('部分商品暂不支持此下单方式 / Недоступный товар');
            var dish=await api('xiaochixinxi/detail/'+encodeURIComponent(item.goodid));
            if (!dish || !Number.isFinite(Number(dish.price)) || Number(dish.price)<0)
              throw new Error('菜品已下架，请返回购物车 / Блюдо недоступно');
            this.$set(item,'price',Number(dish.price));
            if (dish.xiaochimingcheng) this.$set(item,'goodname',dish.xiaochimingcheng);
            if (dish.meishitupian) this.$set(item,'picture',dish.meishitupian);
          }
          this.priceReady=true;
        } catch (e) {this.error=e.message || '获取最新价格失败，请刷新页面';}
        finally {this.loadingPrices=false;}
      },
      submitOrder:async function () {
        if (this.submitting || this.loadingPrices || !this.items.length) return;
        if (!localStorage.getItem('Token')) {this.fail('请先登录 / Войдите в аккаунт');return;}
        this.error='';
        this.submitting=true;
        try {
          if (this.mode==='delivery') {
            if (this.showAddressForm) {
              var saved=await this.saveAddress();
              if (!saved) return;
            }
            if (!this.selectedAddressId) {this.fail('请选择收货地址 / Выберите адрес');return;}
          } else {
            if (!this.pickup.name.trim() || !validPhone(this.pickup.phone)) {
              this.fail('请填写姓名和有效的俄罗斯手机号 / Укажите имя и телефон +7');return;
            }
          }
          var payload={requestId:this.requestId,mode:this.mode,
            addressId:this.mode==='delivery'?this.selectedAddressId:null,
            name:this.mode==='pickup'?this.pickup.name.trim():null,
            phone:this.mode==='pickup'?this.pickup.phone.trim():null,
            items:this.items.map(function (i) {return {tablename:i.tablename,goodid:i.goodid,
              buynumber:i.buynumber,cartId:i.id || null};})};
          var result=await post('checkout/submit',payload);
          this.success=result;
          this.paymentState='not_started';
          this.paymentMessage='';
          if (validOrder(result.orderId)) {
            // Preserve the submitted order on refresh; status endpoint verifies customer ownership.
            var resume=new URL(window.location.href);
            resume.searchParams.set('paymentReturn','1');resume.searchParams.set('orderId',result.orderId);
            window.history.replaceState(null,'',resume.toString());
          } else this.paymentMessage='订单编号无效，请联系餐厅 / Некорректный номер заказа';
          localStorage.removeItem('orderGoods');
          localStorage.setItem('xiuhua_cart_refresh',String(Date.now()));
          window.scrollTo({top:0,behavior:'smooth'});
          if (validOrder(result.orderId)) await this.startTestPayment();
        } catch (e) {
          this.fail(e.message || '提交订单失败，请重试 / Не удалось оформить заказ');
          console.error('Checkout failed',e);
        } finally {this.submitting=false;}
      }
    },
    mounted:function () {
      var self=this;
      if (this.paymentReturn) {
        this.success={orderId:returnOrder};
        this.refreshTestPayment();
        return;
      }
      if (!localStorage.getItem('Token')) this.error='请先登录 / Войдите в аккаунт';
      this.loadAddresses().then(function () {
        if (self.selectedAddress) {
          self.pickup.name=self.selectedAddress.name || '';
          self.pickup.phone=self.selectedAddress.phone || '';
        }
      });
      this.loadPrices();
    }
  });
})();
