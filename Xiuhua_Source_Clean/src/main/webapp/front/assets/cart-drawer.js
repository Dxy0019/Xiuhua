(function () {
  'use strict';
  var appRoot = new URL('../', window.location.href);
  const {api:API,refreshCart} = XiuhuaShowcase;
  var post = function (path, data) {
    return API(path, {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
  };
  var drawer = new Vue({
    el:'#cartDrawerApp',
    data: function () {
      return {lang:XHLocale.lang,dataList:[],loaded:false,loading:true,error:'',loginRequired:false,notice:'',busy:{}};
    },
    computed: {
      isWorking:function(){return this.loading || this.hasBusy;},
      blocked:function() { return this.dataList.some(item=>this.issue(item)); },
      totalPrice: function () {
        var total = this.dataList.reduce(function (n, item) {
          return n + (Number(item.price) || 0) * (Number(item.buynumber) || 0);
        }, 0);
        return Math.round(total * 100) / 100;
      },
      hasBusy: function () {
        return Object.keys(this.busy).some(function (id) { return !!this.busy[id]; }, this);
      }
    },
    methods: {
      t:function(zh,ru){return this.lang==='zh'?zh:ru;},
      close:function(){closeDrawer();},
      clear:function(){
        if(this.isWorking||!this.dataList.length||!confirm(this.t('清空购物车？','Очистить корзину?')))return;
        return this.removeItems('clear',this.dataList);
      },
      changed:function(){
        try { localStorage.setItem('xiuhua_cart_refresh',String(Date.now())); } catch {}
      },
      issue:function(item){
        if (Number(item.unavailable)) return this.t('已下架，请移除','Блюдо недоступно. Удалите его.');
        if (item.stock!=null && item.buynumber>item.stock)
          return this.t('库存不足，剩余 '+item.stock+' 份','Осталось порций: '+item.stock);
        if (item.buynumber>99) return this.t('每种菜最多 99 份','Не более 99 порций');
        return '';
      },
      formatMoney: function (amount) {
        if (amount == null) return '—';
        var n = Number(amount);
        return Number.isFinite(n) ? n.toLocaleString('ru-RU', {minimumFractionDigits:Number.isInteger(n) ? 0 : 2, maximumFractionDigits:2}) + ' ₽' : '—';
      },
      itemName:function(item){return this.t(item.goodname,item.russianname||item.goodname);},
      photo:function(item){return window.XiuhuaImages.resolve(item.picture,appRoot);},
      photoError:function(event){event.target.style.display='none';},
      inform: function (value) { this.notice = value; },
      loadCart: async function () {
        var userId = localStorage.getItem('userid');
        var token = localStorage.getItem('Token');
        if (!userId || !token || token === 'null') {
          this.dataList=[];this.loaded=false;
          this.loading = false;
          this.loginRequired = true;
          this.error = XHLocale.t('请先登录后查看购物车。','Войдите, чтобы открыть корзину.');
          return;
        }
        const generation = this.loadGeneration = (this.loadGeneration || 0) + 1;
        this.loading = true; this.error = ''; this.loginRequired = false;
        try {
          const items = await refreshCart();
          if (!items || generation!==this.loadGeneration) return;
          this.dataList = items;
          this.loaded = true;
        } catch (e) {
          if (generation!==this.loadGeneration) return;
          this.error = XHLocale.t('购物车加载失败，请重试。','Не удалось загрузить корзину.');
          console.error('Cart load failed', e);
        } finally { if (generation===this.loadGeneration) this.loading = false; }
      },
      change: function (item, diff) {
        const next = Number(item.buynumber) + diff;
        if (next <= 0) return this.remove(item);
        return this.mutate(String(item.id),'cart/update',{
          id:item.id,goodid:item.goodid,buynumber:next,expectedQuantity:item.buynumber
        });
      },
      remove: function (item) {
        return this.removeItems(String(item.id),[item]);
      },
      removeItems: function (key,items) {
        return this.mutate(key,'cart/delete',items.map(item=>({id:item.id,expectedQuantity:item.buynumber})));
      },
      mutate: async function (id,route,payload) {
        if (this.isWorking) return;
        this.notice='';
        this.$set(this.busy, id, true);
        try {
          await post(route,payload);
          await this.loadCart();
          await this.changed();
          this.notice='';
        } catch (e) {
          if (e.code===409 || e.code===404 || !e.code) {
            await this.loadCart();
            await this.changed();
          }
          this.inform(e.code ? XHLocale.message(e.message) :
            this.t('未收到数量确认，请核对购物车后重试。','Проверьте количество в корзине и повторите попытку.'));
        } finally { this.$delete(this.busy, id); }
      },
      checkout: function () {
        if (!this.dataList.length || this.blocked || this.error || this.isWorking) return;
        if (this.dataList.length>30) {
          this.inform(this.t('每笔订单最多 30 种菜品，请移除多余菜品后结算。','Не более 30 разных блюд. Удалите лишние позиции.'));
          return;
        }
        localStorage.setItem('orderGoods', JSON.stringify(this.dataList));
        window.location.href = './pages/order/confirm.jsp';
      }
    },
    mounted: function () {
      var self = this;
      window.addEventListener('xiuhua:cart-loaded',function(e){if(!self.isWorking){self.dataList=e.detail;self.loaded=true;}});
      window.addEventListener('pageshow', function (e) { if (e.persisted) self.loadCart(); });
      window.addEventListener('storage',function(event){
        if (event.key==='Token' || event.key===null) {
          self.dataList=[]; self.loaded=false;
          if (dialog.open) self.loadCart();
        }
      });
    }
  });
  var dialog=document.getElementById('cartDrawer'), opener=null, closeTimer;
  function openDrawer(){
    if(window.XiuhuaAdminMenuMode)return;
    clearTimeout(closeTimer);
    drawer.lang=XHLocale.lang;
    if (dialog.open) { dialog.classList.add('is-open'); return; }
    drawer.notice='';opener=document.activeElement;
    dialog.showModal();
    document.documentElement.classList.add('cart-drawer-open');
    requestAnimationFrame(()=>requestAnimationFrame(()=>dialog.classList.add('is-open')));
    if(!drawer.hasBusy)drawer.loadCart();
  }
  function closeDrawer(){
    dialog.classList.remove('is-open');
    clearTimeout(closeTimer);
    closeTimer=setTimeout(()=>dialog.close(),matchMedia('(prefers-reduced-motion: reduce)').matches?0:260);
  }
  dialog.addEventListener('cancel',e=>{e.preventDefault();closeDrawer();});
  dialog.addEventListener('click',e=>{if(e.target===dialog){var r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeDrawer();}});
  dialog.addEventListener('close',()=>{document.documentElement.classList.remove('cart-drawer-open');opener?.focus({preventScroll:true});});
  document.querySelectorAll('.nav-cart').forEach(button=>button.addEventListener('click',e=>{e.preventDefault();openDrawer();}));
  if(new URLSearchParams(location.search).get('cart')==='1'){
    var url=new URL(location.href);url.searchParams.delete('cart');history.replaceState(null,'',url);openDrawer();
  }
})();
