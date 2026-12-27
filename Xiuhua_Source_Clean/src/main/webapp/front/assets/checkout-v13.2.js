(function () {
  'use strict';
  var root = new URL('../../../', window.location.href);
  var params = new URLSearchParams(window.location.search);
  // Legacy seating/points orders cannot be silently converted into paid takeout.
  if (params.get('seat') === '1' || params.get('type') === '2') {
    window.location.replace('confirm-legacy.jsp' + window.location.search);
    return;
  }
  const account = XiuhuaCart.session();
  const receiptKey = 'xh-last-order-' + account.id;
  try { localStorage.removeItem('orderGoods'); } catch {}
  function api(path, options) {
    account.check();
    var opts = options || {};
    opts.cache = 'no-store';
    opts.headers = Object.assign({'Accept':'application/json'}, opts.headers || {});
    var token = localStorage.getItem('Token');
    if (token && token !== 'null') opts.headers.Token = token;
    return fetch(new URL(path, root), opts).then(function (response) {
      return response.json().then(function (payload) {
        account.check();
        if (!response.ok && !payload.code) throw new Error('HTTP ' + response.status);
        return payload;
      });
    }).then(function (payload) {
      if (payload.code !== 0) {
        var err = new Error(payload.msg || '请求失败 / Ошибка запроса');
        err.code = payload.code;
        err.quoteChanged = payload.quoteChanged===true;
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
  function validPhone(phone) { return window.XiuhuaPhone.valid(phone); }
  function validateAddress(form) {
    if (!form.name || !form.name.trim()) return '请填写收货人姓名 / Укажите имя получателя';
    if (!validPhone(form.phone)) return '请输入有效的俄罗斯手机号 / Укажите номер в формате +7 999 123-45-67';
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
  // Bind uncertain-submit retries to this customer's server cart only.
  let checkoutKey;
  function checkoutId(items) {
    checkoutKey = 'xh-checkout-' + account.id + '-' + items.map(item =>
      [item.id,item.goodid,item.buynumber].join(':')).sort().join(';');
    try { return sessionStorage.getItem(checkoutKey) || newId(); }
    catch (e) { return newId(); }
  }
  var returnOrder = params.get('submitted');
  function validOrder(id) { return /^XH[0-9a-f]{32}01$/i.test(String(id || '')); }
  new Vue({
    el:'#app',
    data:function () {
      return {mode:'delivery',addresses:[],selectedAddressId:null,noIntercom:false,hasIntercom:false,addressError:'',mapUrl:'',originalAddress:'',deliveryContact:{name:'',phone:''},editingId:null,
        addressForm:freshAddress(),pickup:{name:'',phone:''},items:[],loadingCart:true,cartChanged:false,
        loadingAddresses:true,savingAddress:false,submitting:false,error:'',success:null,reconfirm:false,
        requestId:null,lang:XHLocale.lang,quote:null,quoteIssue:'',quoteSeq:0,offerAccepted:false};
    },
    computed:{
      delivery:function () {return this.mode==='delivery';},
      saved:function () {return !!(this.delivery && this.selectedAddress);},
      contact:function () {return this.delivery ? (this.saved ? this.selectedAddress : this.deliveryContact) : this.pickup;},
      selectedAddress:function () {
        var id = this.selectedAddressId;
        return this.addresses.find(function (a) { return a.id === id; }) || null;
      },
      displayItems:function () {return this.quote ? this.quote.lines : this.items;},
      quoteRequest:function () {
        if(this.loadingCart || this.cartChanged || this.loadingAddresses || !this.items.length || this.success || (this.delivery && !this.saved))return null;
        return {mode:this.mode,addressId:this.delivery?this.selectedAddressId:null,
          items:this.items.map(function(item){
            return {tablename:item.tablename,goodid:item.goodid,buynumber:item.buynumber};
          })};
      },
      totalKnown:function () {return !!this.quote && this.quote.total!==null;},
      canSubmit:function () {
        return !this.loadingCart && !this.cartChanged && !this.submitting && !this.savingAddress && !this.loadingAddresses && this.items.length>0 &&
          (this.delivery && !this.saved || (this.offerAccepted && !!this.quote));
      }
    },
    watch:{quoteRequest:function(){this.offerAccepted=false;this.loadQuote();}},
    methods:{
      legalUrl:XHAgreements.url,
      displayAddress:function(value){return XHLocale.address(value);},
      setTitle:function(){document.title=this.t('确认订单 · 秀华餐厅','Оформление заказа · Ресторан Сюхуа');},
      message:function(value){return XHLocale.message(value);},
      t:function (zh,ru) {return this.lang==='zh'?zh:ru;},
      toggleLanguage:function () {
        this.offerAccepted=false;
        this.lang=this.lang==='zh'?'ru':'zh';
        document.documentElement.lang=this.t("zh-CN","ru");
        XHLocale.save(this.lang);
        this.setTitle();
      },
      money:function (n) {
        var value = Number(n);
        return Number.isFinite(value) ? value.toLocaleString('ru-RU',{minimumFractionDigits:0,maximumFractionDigits:2})+' ₽' : '—';
      },
      fail:function (message) {this.error=message;window.scrollTo({top:0,behavior:'smooth'});},
      openAddress:function () {
        this.error='';
        this.switchAddress(this.selectedAddressId);
        this.$refs.addressDialog.showModal();
        this.$refs.addressDialog.scrollTop=0;
        this.$refs.addressDialog.querySelector('form').scrollTop=0;
      },
      closeAddress:function () {
        if(this.savingAddress)return;
        this.$refs.addressDialog.close();
        this.mapUrl='';
      },
      cancelDialog:function (event) {
        event.preventDefault();
        this.closeAddress();
      },
      showStreet:function () {
        if(this.addressForm.street) this.mapUrl='https://yandex.ru/map-widget/v1/?z=16&text='+encodeURIComponent('Санкт-Петербург, '+this.addressForm.street.replace(/^Санкт-Петербург,?\s*/i,''));
      },
      switchAddress:function (id) {
        var address=this.addresses.find(a=>String(a.id)===String(id));
        var form=freshAddress();
        var contact=address || this.selectedAddress || this.deliveryContact;
        form.name=contact.name || '';
        form.phone=contact.phone || '';
        form.isDefault=address ? address.isdefault==='是' : !this.addresses.length;
        if(address) {
          var parts=address.address.split(', Комментарий: ');
          form.note=parts.slice(1).join(', Комментарий: ');
          var fields={'кв.':'apartment','этаж':'floor','подъезд':'entrance','домофон':'intercom'};
          form.street=parts[0].replace(/, (кв\.|этаж|подъезд|домофон) ([^,]+)/g,function (_,key,value) {
            form[fields[key]]=value;
            return '';
          });
        }
        this.addressForm=form;
        this.hasIntercom=!!form.intercom;
        this.originalAddress=JSON.stringify(form);
        this.editingId=address ? address.id : null;
        this.addressError='';
        this.mapUrl='';
      },
      loadCart:async function () {
        try {
          const rows = await XiuhuaCart.read(api, account);
          this.items = rows.map(item => ({
            id:item.id,goodid:item.goodid,tablename:item.tablename,buynumber:Number(item.buynumber),
            goodname:item.goodname,ruName:item.russianname
          }));
          this.requestId = checkoutId(this.items);
        } catch (e) {
          this.error = '读取购物车失败，请返回购物车重试 / Не удалось загрузить корзину. Вернитесь в корзину.';
        } finally { this.loadingCart = false; }
      },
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
          var selected=all.find(a=>a.id===this.selectedAddressId) || all.find(a=>a.isdefault==='是') || all[0];
          if (selected) this.selectedAddressId=selected.id;
          else this.selectedAddressId=null;
        } catch (e) {
          this.error='无法加载收货地址，请确认已登录 / Не удалось загрузить адреса';
          console.error('Address list error',e);

        } finally {this.loadingAddresses=false;}
      },
      confirmAddress:async function () {
        if(this.savingAddress)return;
        var form=Object.assign({},this.addressForm);
        if(!this.hasIntercom)form.intercom='';
        var issue=validateAddress(form);
        var combined=combinedAddress(form);
        if(issue || combined.length>200) {
          this.addressError=issue || this.t('地址过长，请缩短备注','Адрес слишком длинный');
          return;
        }
        this.savingAddress=true;
        try {
          var id=this.editingId;
          if(!id || JSON.stringify(form)!==this.originalAddress) {
            var payload={name:form.name,phone:form.phone,address:combined,isdefault:form.isDefault?'是':'否'};
            if(id)payload.id=id;
            var result=await post(id?'address/update':'address/add',payload);
            if(!id)id=result.id;
            if(!id)throw new Error(this.t('地址保存失败','Адрес не сохранён'));
            if(form.isDefault)this.addresses.forEach(a=>a.isdefault='否');
            var index=this.addresses.findIndex(a=>a.id===id);
            this.addresses.splice(index<0?this.addresses.length:index,index<0?0:1,Object.assign({id:id},payload));
          }
          this.selectedAddressId=id;
          if(!this.pickup.name && !this.pickup.phone)this.pickup={name:form.name,phone:form.phone};
        } catch(e) {this.addressError=e.message;return;}
        finally {this.savingAddress=false;}
        this.closeAddress();
      },
      removeAddress:async function () {
        if(this.savingAddress || !this.editingId || !window.confirm(this.t('确认删除此地址？','Удалить этот адрес?')))return;
        this.savingAddress=true;
        try {
          await post('address/delete',[this.editingId]);
          this.addresses=this.addresses.filter(a=>a.id!==this.editingId);
          if(this.selectedAddressId===this.editingId)this.selectedAddressId=null;
          this.switchAddress(this.selectedAddressId);
        } catch(e) {this.addressError=e.message;}
        finally {this.savingAddress=false;}
      },
      loadQuote:async function () {
        var request=this.quoteRequest;
        var seq=++this.quoteSeq;
        this.quote=null;
        this.quoteIssue='';
        if(!request)return;
        try {
          var result=await post('checkout/quote',request);
          if(seq!==this.quoteSeq || request!==this.quoteRequest)return;
          var amount=function(value){return Number.isFinite(value) && value>=0;};
          var pending=this.delivery && result.deliveryFee===null && result.total===null;
          if(!amount(result.subtotal) || (!pending && (!amount(result.deliveryFee) || !amount(result.total))))throw new Error();
          if(!result.quoteId || !Array.isArray(result.lines) || result.lines.length!==request.items.length ||
              result.lines.some(line=>!amount(line.price) || !amount(line.total)))throw new Error();
          this.quote=result;
        } catch(e) {
          if(seq!==this.quoteSeq || request!==this.quoteRequest)return;
          this.quoteIssue=e.code && /[一-龥].* \/ .*[а-яё]/i.test(e.message) ? e.message :
            '暂时无法核算订单金额，请重试 / Не удалось рассчитать стоимость заказа. Попробуйте ещё раз.';
        }
      },
      submitOrder:async function () {
        if (!this.canSubmit) return;
        account.check();
        this.error='';
        this.submitting=true;
        try {
          if (this.mode==='delivery') {
            if (!this.saved) {this.openAddress();return;}
          } else {
            if (!this.pickup.name.trim() || !validPhone(this.pickup.phone)) {
              this.fail('请填写姓名和有效的俄罗斯手机号 / Укажите имя и телефон +7');return;
            }
          }
          var payload={requestId:this.requestId,quoteId:this.quote.quoteId,mode:this.mode,
            offerVersion:XHAgreements.version,legalLanguage:this.lang,
            addressId:this.mode==='delivery'?this.selectedAddressId:null,
            noIntercom:this.delivery && this.noIntercom,
            name:this.mode==='pickup'?this.pickup.name.trim():null,
            phone:this.mode==='pickup'?this.pickup.phone.trim():null,
            items:this.items.map(function (i) {return {tablename:i.tablename,goodid:i.goodid,
              buynumber:i.buynumber,cartId:i.id || null};})};
          try { sessionStorage.setItem(checkoutKey,this.requestId); } catch (ignore) {}
          var result=await post('checkout/submit',payload);
          this.success=result;
          try {
            sessionStorage.removeItem(checkoutKey);
            if (validOrder(result.orderId)) {
              sessionStorage.setItem(receiptKey,result.orderId);
              var resume=new URL(window.location.href);
              resume.searchParams.set('submitted',result.orderId);
              window.history.replaceState(null,'',resume.toString());
            }
            localStorage.setItem('xiuhua_cart_refresh',String(Date.now()));
          } catch (ignore) { /* A committed order stays successful if storage is unavailable. */ }
          window.scrollTo({top:0,behavior:'smooth'});
        } catch (e) {
          if (e.quoteChanged) {
            this.offerAccepted=false;
            this.reconfirm=true;
            this.quote=null;
            // Re-read the selected address before requesting new, displayable prices.
            if (this.delivery) await this.loadAddresses();
            else await this.loadQuote();
          }
          this.fail(e.code ? e.message :
            '未收到订单确认，请核对我的订单或按原信息重试 / Нет подтверждения. Проверьте раздел заказов или повторите запрос с теми же данными');
        } finally {this.submitting=false;}
      }
    },
    mounted:function () {
      this.setTitle();
      var self=this;
      document.documentElement.lang=this.t("zh-CN","ru");
      if (!account.signedIn) {
        this.error='请先登录 / Войдите в аккаунт';
        this.loadingCart=this.loadingAddresses=false;
        return;
      }
      try {
        if (validOrder(returnOrder) && sessionStorage.getItem(receiptKey)===returnOrder) {
          this.success={orderId:returnOrder};
          return;
        }
      } catch {}
      window.addEventListener('pageshow', event => { if (event.persisted) location.reload(); });
      window.addEventListener('storage', event => {
        if (event.key === 'xiuhua_cart_refresh' && !this.success) this.cartChanged = true;
      });
      this.loadCart();
      this.loadAddresses().then(function () {
        if (self.selectedAddress) {
          self.pickup.name=self.selectedAddress.name || '';
          self.pickup.phone=self.selectedAddress.phone || '';
        }
      });
    }
  });
})();
