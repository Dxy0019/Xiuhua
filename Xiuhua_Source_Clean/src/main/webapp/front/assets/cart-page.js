(function () {
  'use strict';
  var appRoot = new URL('../../../', window.location.href);
  var API = function (path, options) {
    var opts = options || {};
    opts.headers = Object.assign({'Accept':'application/json'}, opts.headers || {});
    var token = localStorage.getItem('Token');
    if (token && token !== 'null') opts.headers.Token = token;
    return fetch(new URL(path, appRoot), opts).then(function (response) {
      if (!response.ok) throw new Error('HTTP ' + response.status);
      return response.json();
    }).then(function (payload) {
      if (payload.code !== 0) {
        var e = new Error(payload.msg || 'API error');
        e.code = payload.code;
        throw e;
      }
      return payload;
    });
  };
  var post = function (path, data) {
    return API(path, {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
  };
  new Vue({
    el:'#app',
    data: function () {
      return {dataList:[],loading:true,error:'',loginRequired:false,notice:'',busy:{},photoAttempted:{}};
    },
    computed: {
      totalCount: function () {
        return this.dataList.reduce(function (n, item) { return n + (Number(item.buynumber) || 0); }, 0);
      },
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
      formatMoney: function (amount) {
        var n = Number(amount);
        return Number.isFinite(n) ? n.toLocaleString('ru-RU', {minimumFractionDigits:2, maximumFractionDigits:2}) + ' ₽' : '—';
      },
      photo: function (item) {
        return window.XiuhuaImages.resolve(item.picture, appRoot);
      },
      photoError: async function (event, item) {
        var id = String(item.id);
        // Revisit original dish image only once; no infinite error loop.
        if (!this.photoAttempted[id] && String(item.tablename) === 'xiaochixinxi' && item.goodid) {
          this.$set(this.photoAttempted, id, true);
          try {
            var res = await API('xiaochixinxi/info/' + encodeURIComponent(item.goodid));
            var candidate = res.data && res.data.meishitupian;
            var url = window.XiuhuaImages.resolve(candidate, appRoot);
            if (url && url !== event.target.src) {
              this.$set(item, 'picture', candidate);
              return;
            }
          } catch (e) { /* use neutral placeholder */ }
        }
        event.target.onerror = null;
        event.target.style.display = 'none';
      },
      fillMissingPhoto: async function (item) {
        if (String(item.tablename) !== 'xiaochixinxi' || !item.goodid) return;
        try {
          var result = await API('xiaochixinxi/info/' + encodeURIComponent(item.goodid));
          if (result.data && result.data.meishitupian) this.$set(item, 'picture', result.data.meishitupian);
        } catch (e) { console.warn('Dish picture unavailable', e); }
      },
      isBusy: function (item) { return !!this.busy[String(item.id)]; },
      inform: function (value) { this.notice = value; },
      loadCart: async function () {
        var userId = localStorage.getItem('userid');
        var token = localStorage.getItem('Token');
        if (!userId || !token || token === 'null') {
          this.loading = false;
          this.loginRequired = true;
          this.error = '请先登录后查看购物车。 / Войдите, чтобы открыть корзину.';
          return;
        }
        this.loading = true; this.error = ''; this.loginRequired = false;
        try {
          var items = [], page = 1, size = 100, total = null;
          while (page <= 50) {
            var result = await API('cart/list?userid=' + encodeURIComponent(userId) + '&page=' + page + '&limit=' + size);
            var data = result.data || {};
            var part = Array.isArray(data.list) ? data.list : [];
            if (page === 1 && Number.isFinite(Number(data.total))) total = Number(data.total);
            items.push.apply(items, part);
            if (part.length < size || (total !== null && items.length >= total)) break;
            page += 1;
          }
          this.dataList = items.map(function (item) {
            item.buynumber = Math.max(1, Number(item.buynumber) || 1);
            return item;
          });
          var self = this;
          this.dataList.forEach(function (item) {
            if (!self.photo(item)) self.fillMissingPhoto(item);
          });
        } catch (e) {
          this.error = '购物车加载失败，请重试。 / Не удалось загрузить корзину.';
          console.error('Cart load failed', e);
        } finally { this.loading = false; }
      },
      change: async function (item, diff) {
        var id = String(item.id);
        if (this.busy[id]) return;
        var next = Number(item.buynumber) + diff;
        if (next <= 0) { await this.remove(item); return; }
        this.$set(this.busy, id, true);
        try {
          if (diff > 0) {
            var info = await API(encodeURIComponent(item.tablename) + '/info/' + encodeURIComponent(item.goodid));
            var dish = info.data || {};
            if ((Number(dish.onelimittimes) > 0 && next > Number(dish.onelimittimes)) ||
                (Number(dish.alllimittimes) > 0 && next > Number(dish.alllimittimes))) {
              this.inform('已达到购买数量限制。 / Достигнут лимит заказа.');
              return;
            }
          }
          await post('cart/update', Object.assign({}, item, {buynumber:next}));
          this.$set(item, 'buynumber', next);
          localStorage.setItem('xiuhua_cart_refresh', String(Date.now()));
          this.inform('数量已更新 / Количество обновлено');
        } catch (e) {
          this.inform('修改数量失败，请重试。 / Не удалось изменить количество.');
          console.error('Quantity update failed', e);
        } finally { this.$delete(this.busy, id); }
      },
      remove: async function (item) {
        var id = String(item.id);
        if (this.busy[id]) return;
        this.$set(this.busy, id, true);
        try {
          await post('cart/delete', [item.id]);
          this.dataList = this.dataList.filter(function (entry) { return String(entry.id) !== id; });
          localStorage.setItem('xiuhua_cart_refresh', String(Date.now()));
          this.inform('菜品已移除 / Блюдо удалено');
        } catch (e) {
          this.inform('删除失败，请重试。 / Не удалось удалить блюдо.');
          console.error('Cart delete failed', e);
        } finally { this.$delete(this.busy, id); }
      },
      checkout: function () {
        if (!this.dataList.length || this.hasBusy || this.loading) return;
        localStorage.setItem('orderGoods', JSON.stringify(this.dataList));
        window.location.href = '../order/confirm.jsp';
      }
    },
    mounted: function () {
      this.loadCart();
      var self = this;
      window.addEventListener('pageshow', function (e) { if (e.persisted) self.loadCart(); });
      window.addEventListener('storage', function (e) { if (e.key === 'xiuhua_cart_refresh') self.loadCart(); });
    }
  });
})();
