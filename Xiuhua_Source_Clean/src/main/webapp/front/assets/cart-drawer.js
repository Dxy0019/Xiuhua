(function () {
  'use strict';
  var appRoot = new URL('../', window.location.href);
  const {cart} = XiuhuaShowcase;
  var drawer = new Vue({
    el:'#cartDrawerApp',
    data: function () {
      return {lang:XHLocale.lang,dataList:[],loaded:false,loading:true,error:'',loginRequired:false,notice:''};
    },
    computed: {
      isWorking:function(){return this.loading;},
      blocked:function() { return this.dataList.some(item=>this.issue(item)); },
      totalPrice: function () {
        var total = this.dataList.reduce(function (n, item) {
          return n + (Number(item.price) || 0) * (Number(item.buynumber) || 0);
        }, 0);
        return Math.round(total * 100) / 100;
      }
    },
    methods: {
      t:function(zh,ru){return this.lang==='zh'?zh:ru;},
      close:function(){closeDrawer();},
      clear:function(){
        if(this.isWorking||!this.dataList.length||!confirm(this.t('清空购物车？','Очистить корзину?')))return;
        return this.removeItems(this.dataList);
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
      loadCart: function () { return cart.refresh(); },
      change: function (item, diff) {
        const next = Number(item.buynumber) + diff;
        if (next <= 0) return this.remove(item);
        return this.mutate('cart/update', {
          id:item.id,goodid:item.goodid,buynumber:next,expectedQuantity:item.buynumber
        });
      },
      remove: function (item) { return this.removeItems([item]); },
      removeItems: function (items) {
        return this.mutate('cart/delete',items.map(item=>({id:item.id,expectedQuantity:item.buynumber})));
      },
      mutate: async function (route, payload) {
        if (this.isWorking) return;
        this.notice = '';
        this.inform(await cart.mutate(route,payload));
      },
      checkout: function () {
        if (!this.dataList.length || this.blocked || this.error || this.isWorking) return;
        if (this.dataList.length>30) {
          this.inform(this.t('每笔订单最多 30 种菜品，请移除多余菜品后结算。','Не более 30 разных блюд. Удалите лишние позиции.'));
          return;
        }
        cart.account.check();
        window.location.href = './pages/order/confirm.jsp';
      }
    },
    mounted: function () {
      const caption = document.getElementById("cartCaption");
      const badge = document.getElementById("cartBadge");
      const emptyLabel = caption.textContent;
      cart.subscribe(state => {
        this.loading = state.busy;
        this.dataList = state.rows;
        const count = state.rows.reduce((sum,row) => sum + Number(row.buynumber), 0);
        badge.hidden = !count;
        badge.textContent = count > 99 ? '99+' : String(count);
        caption.textContent = count ? this.formatMoney(this.totalPrice) : emptyLabel;
        this.loaded = state.ready || state.rows.length > 0;
        this.loginRequired = !state.account.signedIn || state.error?.code === 401 || state.error?.code === 403;
        this.error = this.loginRequired || state.error
          ? this.t('购物车暂时无法刷新，请重新打开。','Не удалось обновить корзину. Откройте её ещё раз.') : '';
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
    drawer.loadCart();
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
