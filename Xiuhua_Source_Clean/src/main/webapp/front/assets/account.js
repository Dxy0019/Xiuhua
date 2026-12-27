(function () {
  'use strict';
  var root = new URL('../../../', window.location.href);
  var views = ['profile','loyalty','addresses','orders','favorites','privacy'];
  const accountToken = localStorage.getItem('Token');
  const accountId = localStorage.getItem('userid');
  // An open form must never be shown or submitted as the user of a different tab.
  function sameAccount() {
    if (localStorage.getItem('Token') === accountToken && localStorage.getItem('userid') === accountId) return true;
    const account = document.getElementById('xh-account');
    if (account) account.style.visibility = 'hidden';
    location.replace('../login/login.jsp');
    return false;
  }
  window.addEventListener('storage', sameAccount);
  window.addEventListener('pageshow', sameAccount);
  var requestedView = new URLSearchParams(location.search).get('view');
  var initial = views.includes(requestedView) ? requestedView : window.XIUHUA_ACCOUNT_INITIAL_VIEW || 'profile';
  function api(path, options) {
    if (!sameAccount()) return Promise.reject(new Error('Session changed'));
    var opts = options || {};
    opts.headers = Object.assign({Accept:'application/json'}, opts.headers || {});
    if (accountToken && accountToken !== 'null') opts.headers.Token = accountToken;
    return fetch(new URL(path, root), opts).then(function (response) {
      if (!response.ok) throw new Error('HTTP ' + response.status);
      return response.json();
    }).then(function (payload) {
      if (!sameAccount()) throw new Error('Session changed');
      if (payload.code !== 0) {
        var error = new Error(payload.msg || '操作失败 / Ошибка');
        error.code = payload.code;
        throw error;
      }
      return payload.data;
    });
  }
  function post(path, body) {
    return api(path, {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  }
  var favoriteStore;
  function freshAddress() {
    return {id:null,name:'',phone:'',street:'',apartment:'',floor:'',entrance:'',intercom:'',note:'',isDefault:false};
  }
  function phoneValid(s) {
    return XiuhuaPhone.valid(s);
  }
  function buildAddress(form) {
    var parts=[form.street.trim()];
    if (form.apartment.trim()) parts.push('кв. '+form.apartment.trim());
    if (form.floor.trim()) parts.push('этаж '+form.floor.trim());
    if (form.entrance.trim()) parts.push('подъезд '+form.entrance.trim());
    if (form.intercom.trim()) parts.push('домофон '+form.intercom.trim());
    if (form.note.trim()) parts.push('Комментарий: '+form.note.trim());
    return parts.join(', ');
  }
  function splitAddress(raw) {
    var f=freshAddress();
    var segments=String(raw || '').split(/, (?=(?:кв\.|этаж|подъезд|домофон|Комментарий:))/);
    f.street=segments.shift() || '';
    segments.forEach(function (part) {
      if (part.indexOf('кв. ')===0) f.apartment=part.slice(4);
      else if (part.indexOf('этаж ')===0) f.floor=part.slice(5);
      else if (part.indexOf('подъезд ')===0) f.entrance=part.slice(8);
      else if (part.indexOf('домофон ')===0) f.intercom=part.slice(8);
      else if (part.indexOf('Комментарий: ')===0) f.note=part.slice(13);
    });
    return f;
  }
  function pageData(payload) {
    return payload && Array.isArray(payload.list) ? payload.list : [];
  }
  new Vue({
    el:'#xh-account',
    data:function () {return {
      lang:XHLocale.lang,languages:false,
      preferences:null,preferenceBusy:false,preferenceError:false,preferenceSaved:false,
      loyalty:null,tierRules:[],loadingLoyalty:false,loyaltyError:false,
      tab:initial,notice:'',noticeType:'success',loadingProfile:true,savingProfile:false,uploading:false,
      profile:{id:null,gerenzhanghao:'',xingming:'',shoujihaoma:'',xingbie:'',nianling:null,xiangpian:'',money:null},avatarSrc:'',
      orderStatuses:[{value:'全部',zh:'全部',ru:'Все'},{value:'未支付',zh:'待接单',ru:'Ожидает'},{value:'已接单',zh:'已接单',ru:'Принят'},{value:'制作中',zh:'制作中',ru:'Готовится'},{value:'配送中',zh:'配送中',ru:'В пути'},{value:'已支付',zh:'已支付',ru:'Оплачено'},{value:'已发货',zh:'配送中',ru:'В пути'},{value:'已完成',zh:'已完成',ru:'Завершено'},{value:'已取消',zh:'已取消',ru:'Отменено'},{value:'已退款',zh:'退款记录',ru:'Возвраты'}],
      orderStatus:'全部',orderRequest:0,orders:[],orderPage:1,orderLimit:10,orderTotal:0,loadingOrders:false,ordersLoaded:false,confirmingOrder:false,
      addresses:[],loadingAddresses:false,addressesLoaded:false,addressEditing:false,addressForm:freshAddress(),savingAddress:false,
      dishNames:{},favorites:[],loadingFavorites:false,favoritesLoaded:false
    };},
    computed:{
      titles:function(){return XHLocale.accountTitles[this.lang];},
      levels:function(){
        var names=[this.t('基础会员','Новичок в городе'),this.t('街区行家','Знаток района'),this.t('本地美食家','Местный гурман'),this.t('人气食客','Культовый горожанин'),this.t('城市传奇','Городская легенда')];
        return this.tierRules.map(function(rule,i){
          return {name:names[i],limit:rule.minimum.toLocaleString('ru-RU'),delivery:rule.delivery,restaurant:rule.restaurant};
        });
      },
      initials:function () {var name=this.profile.xingming || this.profile.gerenzhanghao || this.t('秀华','Сюхуа');return name.trim().slice(0,1).toUpperCase();},
      orderGroups:function () {
        var grouped=[],index=Object.create(null);
        this.orders.forEach(function (item) {
          var original=String(item.orderid || item.id || '');
          var key=item.orderPrefix || 'legacy:'+item.id;
          if (!Object.prototype.hasOwnProperty.call(index,key)) {
            index[key]=grouped.length;
            grouped.push({key:key,orderid:item.orderPrefix || original,status:item.status,addtime:item.addtime,address:item.address,items:[],subtotal:0,canCancel:Number(item.canCancel)===1,deliveryFee:item.deliveryFee,paymentMode:item.paymentMode,paymentStatus:item.paymentStatus});
          }
          var g=grouped[index[key]];
          g.items.push(item);
          g.subtotal+=Number(item.total || 0);
        });
        return grouped;
      }
    },
    methods:{
      revealTab:function(){
        this.$nextTick(function(){
          const current=this.$el.querySelector('aside [aria-current=page]');
          if(!current)return;
          const nav=current.parentElement;
          if(nav.scrollWidth>nav.clientWidth)nav.scrollLeft=current.offsetLeft-nav.offsetLeft-(nav.clientWidth-current.offsetWidth)/2;
        });
      },
      displayAddress:function(value){return XHLocale.address(value);},
      orderAddress:function(value){return XHLocale.orderAddress(value);},
      dishName:function(item){
        var names=this.dishNames[item.goodid || item.refid];
        return names && names[this.lang] || item.goodname || item.name;
      },
      loadDishNames:async function(rows){
        var ids=rows.map(row=>row.goodid || row.refid).filter(Boolean);
        if(!ids.some(id=>!this.dishNames[id]))return;
        this.dishNames=await XHLocale.dishNames();
      },
      t:function(zh,ru){return this.lang==='zh'?zh:ru;},
      localMessage:function(text){
        text=XHLocale.message(text);
        if(this.lang==='ru' && /[一-龥]/.test(text))return 'Не удалось выполнить действие. Проверьте вход в аккаунт.';
        if(this.lang==='zh' && /[а-яА-Я]/.test(text))return '操作未完成，请检查登录状态。';
        return text;
      },
      setLang:function(lang){
        this.lang=lang;
        this.languages=false;
        document.documentElement.lang=lang==='zh'?'zh-CN':'ru';
        document.title=this.t('个人中心','Личный кабинет')+' · Xiuhua';
        XHLocale.save(lang);
        this.revealTab();
      },
      legalUrl:XHAgreements.url,
      updatePreferences:async function(documentCode,accepted){
        if(this.preferenceBusy)return;
        this.preferenceBusy=true;
        this.preferenceError=this.preferenceSaved=false;
        try {
          if(!accountToken || accountToken==='null')throw new Error();
          const data=documentCode ? await post('legal/preferences',{
            document:documentCode,accepted:accepted,version:XHAgreements.version,legalLanguage:this.lang
          }) : await api('legal/preferences',{cache:'no-store'});
          if(typeof data.consent!=='boolean' || typeof data.marketing!=='boolean')throw new Error();
          this.preferences=data;
          this.preferenceSaved=!!documentCode;
        } catch(e) {
          this.preferences=null;
          this.preferenceError=true;
        } finally { this.preferenceBusy=false; }
      },
      loadLoyalty:async function(){
        if(this.loadingLoyalty)return;
        this.loadingLoyalty=true;
        this.loyaltyError=false;
        this.loyalty=null;
        var token=localStorage.getItem('Token');
        try {
          if(!token || token==='null')throw new Error();
          var summary=await api('loyalty/summary',{cache:'no-store',redirect:'error'});
          if(token!==localStorage.getItem('Token') || !summary || typeof summary.enabled!=='boolean')throw new Error();
          if(!Array.isArray(summary.tiers) || !summary.tiers.length || summary.tiers.some(rule=>
              ![rule.minimum,rule.delivery,rule.restaurant].every(Number.isInteger)))throw new Error();
          this.tierRules=summary.tiers;
          if(!summary.enabled)return;
          if(!Number.isInteger(summary.level) || !this.levels[summary.level] ||
             !Number.isSafeInteger(summary.points) || !Number.isFinite(summary.spend) ||
             (summary.next!==null && (!Number.isFinite(summary.next) || summary.next<=0 || !Number.isFinite(summary.remaining))))throw new Error();
          this.loyalty=summary;
        } catch(e) {
          this.loyaltyError=true;
        } finally {
          this.loadingLoyalty=false;
        }
        if(this.loyalty)this.$nextTick(function(){
          var row=this.$refs.tiers;
          if(this.loyalty && row && row.firstElementChild)row.scrollLeft=this.loyalty.level*(row.firstElementChild.offsetWidth+16);
        });
      },
      slide:function(direction){
        var row=this.$refs.tiers;
        row.scrollBy({left:direction*(row.firstElementChild.offsetWidth+16)});
      },
      message:function (text,type) {this.notice=text;this.noticeType=type || 'success';},
      openTab:function (name) {
        if (this.tab===name) return;
        this.tab=name;this.notice='';
        this.revealTab();
        var url = new URL(location.href);
        url.searchParams.set('view',name);
        history.replaceState(null,'',url.href);
        if (name==='loyalty') this.loadLoyalty();
        if (name==='privacy') this.updatePreferences();
        if (name==='orders' && !this.ordersLoaded) this.loadOrders();
        if (name==='addresses' && !this.addressesLoaded) this.loadAddresses();
        if (name==='favorites' && !this.favoritesLoaded) this.loadFavorites();
      },
      imageUrl:function (value) {
        if (!value) return '';
        try {
          if (/^https?:\/\//i.test(value)) return value;
          return new URL(String(value).replace(/^\/+/,''),root).href;
        } catch (e) {return '';}
      },
      dishImage:function (item) {
        var path=item.picture || '';
        if (window.XiuhuaImages) return window.XiuhuaImages.resolve(path,root) || window.XiuhuaImages.fallback(root);
        return this.imageUrl(path);
      },
      dishError:function (event) {
        var fallback=window.XiuhuaImages && window.XiuhuaImages.fallback(root);
        if (fallback && event.target.src!==fallback) event.target.src=fallback;
        else event.target.style.visibility='hidden';
      },
      money:function (n) {return Number(n || 0).toLocaleString(this.lang==='ru'?'ru-RU':'zh-CN',{minimumFractionDigits:2,maximumFractionDigits:2})+' ₽';},
      lineTotal:function (item) {return Number(item.price || 0)*Number(item.buynumber || 0);},
      formatDate:function (s) {if (!s) return '';var d=new Date(String(s).replace(/-/g,'/'));return isNaN(d.getTime()) ? String(s) : d.toLocaleString(this.lang==='ru'?'ru-RU':'zh-CN',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'});},
      statusLabel:function (status) {var labels={'未支付':'待餐厅接单 / Ожидает принятия','已接单':'已接单 / Принят','制作中':'制作中 / Готовится','配送中':'配送中 / В пути','已支付':'已支付 / Оплачено','已发货':'配送中 / В пути','已完成':'已完成 / Завершено','已取消':'已取消 / Отменено','已退款':'已退款 / Возврат'};return this.localMessage(labels[status] || status || '—');},
      paymentLabel:function (group) {
        if (group.paymentMode==='prepaid') {
          if (group.paymentStatus==='paid') return this.t('测试支付成功','Тестовая оплата подтверждена');
          if (group.paymentStatus==='partially_refunded') return this.t('测试支付已部分退款','Частичный возврат тестового платежа');
          if (group.paymentStatus==='refunded') return this.t('测试支付已全额退款','Полный возврат тестового платежа');
          return this.t('测试支付未确认','Тестовая оплата не подтверждена');
        }
        if (group.paymentMode==='offline') return this.t('线下付款','Оплата в ресторане или курьеру');
        return this.t('历史付款记录未核实','История оплаты не проверена');
      },
      statusClass:function (status) {if (status==='未支付') return 'pending';if (status==='已接单'||status==='制作中'||status==='配送中'||status==='已支付'||status==='已发货'||status==='已完成') return 'paid';if (status==='已取消'||status==='已退款') return 'cancelled';return '';},
      isDelivery:function (group) {return String(group.address || '').indexOf('外卖')>=0 || String(group.address || '').indexOf('Доставка')>=0;},
      loadProfile:async function () {
        this.loadingProfile=true;
        try {
          var data=await api('yonghu/session');
          if (!data) throw new Error('无法读取个人资料 / Нет данных профиля');
          this.profile={id:data.id,gerenzhanghao:data.gerenzhanghao || '',xingming:data.xingming || '',shoujihaoma:data.shoujihaoma || '',xingbie:data.xingbie || '',nianling:data.nianling,xiangpian:data.xiangpian || '',money:data.money};
          if (/^file\/avatar\/[a-f0-9]{32}$/.test(data.xiangpian)) {
            var photo=await fetch(new URL(data.xiangpian,root),{headers:{Token:accountToken || ''},redirect:'error'});
            this.avatarSrc=photo.ok ? URL.createObjectURL(await photo.blob()) : '';
          } else {
            this.avatarSrc=this.imageUrl(data.xiangpian);
          }
        } catch (e) {this.message(e.message || '请先登录 / Войдите в аккаунт','error');}
        finally {this.loadingProfile=false;}
      },
      saveProfile:async function () {
        if (this.savingProfile || this.uploading) return;
        if (!this.profile.id) {this.message('请先登录 / Войдите в аккаунт','error');return;}
        if (!phoneValid(this.profile.shoujihaoma)) {this.message('请输入有效的俄罗斯手机号 / Неверный номер +7','error');return;}
        var age=this.profile.nianling;
        if (age!=='' && age!==null && age!==undefined && (!Number.isInteger(Number(age)) || Number(age)<1 || Number(age)>120)) {this.message('年龄应为1–120之间的整数 / Укажите возраст от 1 до 120 лет','error');return;}
        this.savingProfile=true;
        try {
          // Deliberately omit passport number, balance and password from the request.
          this.profile.shoujihaoma=XiuhuaPhone.normalize(this.profile.shoujihaoma);
          await post('yonghu/update',{id:this.profile.id,xingming:this.profile.xingming,shoujihaoma:this.profile.shoujihaoma,xingbie:this.profile.xingbie,nianling:age===''?null:age,xiangpian:this.profile.xiangpian});
          this.message('个人资料已保存 / Профиль сохранён');
        } catch (e) {this.message(e.message || '保存失败 / Ошибка сохранения','error');}
        finally {this.savingProfile=false;}
      },
      uploadAvatar:async function (event) {
        if (this.uploading || this.savingProfile) return;
        var file=event.target.files && event.target.files[0];
        if (!file) return;
        if (['image/png','image/jpeg','image/webp'].indexOf(file.type)<0 || file.size>5*1024*1024) {this.message('请上传不超过5 MB的 JPG/PNG/WEBP 图片 / Выберите JPG, PNG или WEBP до 5 МБ','error');event.target.value='';return;}
        this.uploading=true;
        try {
          var bitmap=await createImageBitmap(file);
          var canvas=document.createElement('canvas');
          var scale=Math.min(1,1536/Math.max(bitmap.width,bitmap.height));
          canvas.width=Math.max(1,Math.round(bitmap.width*scale));
          canvas.height=Math.max(1,Math.round(bitmap.height*scale));
          canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);
          bitmap.close();
          var preview=await new Promise(function (resolve) {
            canvas.toBlob(resolve,file.type==='image/png'?'image/png':'image/jpeg',0.9);
          });
          var data=new FormData();data.append('file',preview,'avatar');
          if (!sameAccount()) return;
          var response=await fetch(new URL('file/upload',root),{method:'POST',headers:{Token:accountToken || ''},body:data});
          if (!response.ok) throw new Error('HTTP '+response.status);
          var result=await response.json();
          if (!sameAccount()) return;
          if (result.code!==0) throw new Error(result.msg || '上传失败 / Ошибка загрузки');
          if (result.avatarPath) {
            this.profile.xiangpian=result.avatarPath;
          } else {throw new Error('上传接口没有返回文件名 / Нет имени файла');}
          if (this.avatarSrc.startsWith('blob:')) URL.revokeObjectURL(this.avatarSrc);
          this.avatarSrc=URL.createObjectURL(preview);
          this.message('头像已上传，请点击“保存修改” / Сохраните изменения');
        } catch (e) {this.message(e.message || '上传失败 / Ошибка загрузки','error');}
        finally {this.uploading=false;event.target.value='';}
      },
      changeStatus:function (status) {if (this.orderStatus===status) return;this.orderStatus=status;this.orderPage=1;this.loadOrders();},
      goOrderPage:function (page) {this.orderPage=page;this.loadOrders();},
      loadOrders:async function () {
        var request=++this.orderRequest;
        this.loadingOrders=true;
        try {
          var q=new URLSearchParams({page:String(this.orderPage),limit:String(this.orderLimit)});
          if (this.orderStatus!=='全部') q.set('status',this.orderStatus);
          var data=await api('orders/list?grouped=1&'+q.toString());
          if (request!==this.orderRequest) return;
          this.orders=pageData(data);this.loadDishNames(this.orders);this.orderTotal=Number(data && data.total) || 0;this.ordersLoaded=true;
        } catch (e) {
          if (request!==this.orderRequest) return;
          this.orders=[];this.orderTotal=0;this.ordersLoaded=false;
          this.message(e.message || '订单加载失败 / Ошибка загрузки заказов','error');
        } finally {if (request===this.orderRequest) this.loadingOrders=false;}
      },
      cancelOrder:async function (group) {
        if (!group.canCancel || group.status!=='未支付' || this.confirmingOrder) return;
        if (!window.confirm(this.t('确认取消整笔订单及所有菜品？','Отменить весь заказ?'))) return;
        this.confirmingOrder=true;
        try {
          await post('orders/cancel',{orderid:group.items[0].orderid});
          this.message('订单已取消 / Заказ отменён');this.orderPage=1;await this.loadOrders();
        } catch (e) {this.message(e.message || '操作失败 / Ошибка','error');}
        finally {this.confirmingOrder=false;}
      },
      loadAddresses:async function () {
        this.loadingAddresses=true;
        try {
          var all=[];
          for (var page=1;page<=20;page++) {
            var data=await api('address/list?page='+page+'&limit=100');
            var chunk=pageData(data);all.push.apply(all,chunk);
            if (chunk.length<100) break;
          }
          this.addresses=all;this.addressesLoaded=true;
        } catch (e) {this.message(e.message || '地址加载失败 / Ошибка загрузки адресов','error');}
        finally {this.loadingAddresses=false;}
      },
      newAddress:function () {this.addressForm=freshAddress();this.addressForm.isDefault=this.addresses.length===0;this.addressForm.name=this.profile.xingming || '';this.addressForm.phone=this.profile.shoujihaoma || '';this.addressEditing=true;this.notice='';},
      editAddress:function (a) {var f=splitAddress(a.address);f.id=a.id;f.name=a.name || '';f.phone=a.phone || '';f.isDefault=a.isdefault==='是';this.addressForm=f;this.addressEditing=true;this.notice='';},
      cancelAddress:function () {this.addressEditing=false;this.addressForm=freshAddress();},
      saveAddress:async function () {
        if (this.savingAddress) return;
        var f=this.addressForm;
        if (!f.name.trim() || !f.street.trim()) {this.message('请填写姓名和完整地址 / Укажите имя и адрес','error');return;}
        if (!phoneValid(f.phone)) {this.message('请输入有效的俄罗斯手机号，例如 +7 999 123-45-67 / Укажите телефон в формате +7 999 123-45-67','error');return;}
        var address=buildAddress(f);
        if (address.length>200) {this.message('地址最多200字 / Адрес слишком длинный','error');return;}
        this.savingAddress=true;
        try {
          var body={name:f.name.trim(),phone:f.phone.trim(),address:address,isdefault:f.isDefault?'是':'否'};
          if (f.id) body.id=f.id;
          await post(f.id?'address/update':'address/add',body);
          this.addressEditing=false;await this.loadAddresses();
          this.message('地址已保存 / Адрес сохранён');
        } catch (e) {this.message(e.message || '保存失败 / Ошибка сохранения','error');}
        finally {this.savingAddress=false;}
      },
      makeDefault:async function (a) {
        try {await post('address/update',{id:a.id,name:a.name,phone:a.phone,address:a.address,isdefault:'是'});await this.loadAddresses();this.message('已设为默认地址 / Основной адрес обновлён');}
        catch (e) {this.message(e.message || '设置失败 / Ошибка','error');}
      },
      deleteAddress:async function (a) {
        if (!window.confirm(this.t('确认删除此地址？','Удалить этот адрес?'))) return;
        try {await post('address/delete',[a.id]);await this.loadAddresses();this.message('地址已删除 / Адрес удалён');}
        catch (e) {this.message(e.message || '删除失败 / Ошибка удаления','error');}
      },
      loadFavorites:async function () {
        this.loadingFavorites=true;
        try {
          if (!favoriteStore) {
            favoriteStore=XiuhuaFavorites.create(root,{
              onChange:rows=>{
                this.favorites=rows;
                this.favoritesLoaded=true;
                this.loadDishNames(rows);
              },
              onError:message=>this.message(message,'error')
            });
          }
          await favoriteStore.start();
        }
        finally {this.loadingFavorites=false;}
      },
      removeFavorite:function (fav) {if (sameAccount()) return favoriteStore.remove(fav.refid);},
      favoriteUrl:function (fav) {if (fav.tablename==='xiaochixinxi' && /^\d+$/.test(String(fav.refid))) return '../../index.jsp?dish='+encodeURIComponent(fav.refid)+'#menu';return '../../index.jsp#menu';},
      logout:async function () {
        if (!sameAccount()) return;
        await XiuhuaCustomerSession.logout(root);
        window.location.href='../login/login.jsp';
      }
    },
    mounted:function () {
      this.setLang(this.lang);
      this.loadProfile();
      if (this.tab==='loyalty') this.loadLoyalty();
      if (this.tab==='privacy') this.updatePreferences();
      if (this.tab==='orders') this.loadOrders();
      if (this.tab==='addresses') this.loadAddresses();
      if (this.tab==='favorites') this.loadFavorites();
    }
  });
})();
