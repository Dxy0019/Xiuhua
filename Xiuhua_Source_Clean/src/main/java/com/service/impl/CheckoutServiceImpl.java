package com.service.impl;

import com.baomidou.mybatisplus.mapper.EntityWrapper;
import com.entity.AddressEntity;
import com.entity.CartEntity;
import com.entity.OrdersEntity;
import com.entity.XiaochixinxiEntity;
import com.entity.dto.CheckoutRequest;
import com.service.AddressService;
import com.service.CartService;
import com.service.CheckoutService;
import com.service.OrdersService;
import com.service.XiaochixinxiService;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.atomic.AtomicLong;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

/**
 * Creates unpaid orders using trusted DB prices. Does not deduct wallet balances,
 * change payment state, charge delivery, or reserve stock. Service transaction is
 * provided by spring-mybatis.xml (com.service..* advice).
 */
@Service("checkoutService")
public class CheckoutServiceImpl implements CheckoutService {
    private static final AtomicLong LAST_ID = new AtomicLong();
    private static long nextId() {
        while (true) {
            long previous = LAST_ID.get();
            long next = Math.max(System.currentTimeMillis() * 1000L, previous + 1L);
            if (LAST_ID.compareAndSet(previous, next)) return next;
        }
    }
    @Autowired private AddressService addressService;
    @Autowired private CartService cartService;
    @Autowired private OrdersService ordersService;
    @Autowired private XiaochixinxiService dishService;

    private String required(String input, int max, String message) {
        String value = input == null ? "" : input.trim();
        if (value.isEmpty() || value.length() > max || value.indexOf('\n') >= 0 || value.indexOf('\r') >= 0)
            throw new IllegalArgumentException(message);
        return value;
    }

    private boolean russianPhone(String phone) {
        return phone.replaceAll("[^0-9]", "").matches("(?:7|8)[0-9]{10}");
    }

    @Override
    public Map<String, Object> createCheckout(CheckoutRequest request, Long userId) {
        if (request == null || userId == null) throw new IllegalArgumentException("请先登录 / Авторизуйтесь");
        String requestId = required(request.getRequestId(), 36, "订单请求编号无效 / Некорректный запрос").replace("-", "");
        if (!requestId.matches("[a-fA-F0-9]{32}"))
            throw new IllegalArgumentException("订单请求编号无效 / Некорректный запрос");
        if (request.getItems() == null || request.getItems().isEmpty() || request.getItems().size() > 30)
            throw new IllegalArgumentException("请选择 1–30 道菜品 / Выберите от 1 до 30 блюд");

        String mode = request.getMode();
        String name;
        String phone;
        String destination;
        if ("delivery".equals(mode)) {
            if (request.getAddressId() == null) throw new IllegalArgumentException("请选择或保存收货地址 / Выберите адрес");
            AddressEntity address = addressService.selectById(request.getAddressId());
            if (address == null || !userId.equals(address.getUserid()))
                throw new IllegalArgumentException("收货地址无效 / Адрес недоступен");
            name = required(address.getName(), 80, "收货人姓名无效 / Проверьте имя");
            phone = required(address.getPhone(), 24, "联系电话无效 / Проверьте телефон");
            destination = required(address.getAddress(), 200, "收货地址无效 / Проверьте адрес");
        } else if ("pickup".equals(mode)) {
            name = required(request.getName(), 80, "请填写姓名 / Укажите имя");
            phone = required(request.getPhone(), 24, "请填写电话 / Укажите телефон");
            destination = "";
        } else {
            throw new IllegalArgumentException("配送方式无效 / Способ получения не поддерживается");
        }
        if (!russianPhone(phone)) throw new IllegalArgumentException("请输入有效的俄罗斯手机号 / Проверьте номер +7");
        String snapshot = ("delivery".equals(mode) ? "外卖 / Доставка" : "自取 / Самовывоз")
                + " | " + name + " | " + phone + ("delivery".equals(mode) ? " | " + destination : "");
        if ("delivery".equals(mode) && request.isNoIntercom()) {
            snapshot += " | Не звонить в домофон";
        }
        if (snapshot.length() > 200)
            throw new IllegalArgumentException("地址信息过长，请缩短备注 / Слишком длинный адрес");

        String prefix = "XH" + requestId.toUpperCase();
        String firstOrderId = prefix + "01";
        OrdersEntity existing = ordersService.selectOne(new EntityWrapper<OrdersEntity>().eq("orderid", firstOrderId));
        if (existing != null) {
            if (!userId.equals(existing.getUserid())) throw new IllegalArgumentException("订单编号冲突，请刷新页面");
            Map<String, Object> duplicate = new HashMap<String, Object>();
            duplicate.put("alreadySubmitted", true);
            duplicate.put("orderId", firstOrderId);
            return duplicate;
        }

        Set<Long> goods = new HashSet<Long>();
        Set<Long> cartIds = new HashSet<Long>();
        List<OrdersEntity> orders = new ArrayList<OrdersEntity>();
        BigDecimal subtotal = BigDecimal.ZERO;
        int index = 0;
        for (CheckoutRequest.Line line : request.getItems()) {
            if (line == null || !"xiaochixinxi".equals(line.getTablename()) || line.getGoodid() == null
                    || line.getBuynumber() == null || line.getBuynumber() < 1 || line.getBuynumber() > 99)
                throw new IllegalArgumentException("购物车商品无效 / Некорректная позиция корзины");
            if (!goods.add(line.getGoodid())) throw new IllegalArgumentException("请合并重复菜品 / Повторяющееся блюдо");
            XiaochixinxiEntity dish = dishService.selectById(line.getGoodid());
            if (dish == null || dish.getPrice() == null || !Float.isFinite(dish.getPrice()) || dish.getPrice() < 0)
                throw new IllegalArgumentException("部分菜品已下架或价格无效，请返回购物车 / Блюдо недоступно");
            BigDecimal unitPrice = new BigDecimal(dish.getPrice().toString()).setScale(2, RoundingMode.HALF_UP);
            BigDecimal lineTotal = unitPrice.multiply(BigDecimal.valueOf(line.getBuynumber()));
            subtotal = subtotal.add(lineTotal);
            if (subtotal.compareTo(new BigDecimal("10000000")) > 0)
                throw new IllegalArgumentException("订单金额超出限制 / Превышен лимит суммы");

            if (line.getCartId() != null) {
                if (!cartIds.add(line.getCartId())) throw new IllegalArgumentException("重复购物车项目 / Дубликат корзины");
                CartEntity cart = cartService.selectById(line.getCartId());
                if (cart == null || !userId.equals(cart.getUserid()) || !line.getGoodid().equals(cart.getGoodid())
                        || !"xiaochixinxi".equals(cart.getTablename()))
                    throw new IllegalArgumentException("购物车已更新，请返回购物车刷新 / Обновите корзину");
            }
            OrdersEntity order = new OrdersEntity();
            order.setId(nextId());
            order.setOrderid(prefix + String.format("%02d", ++index));
            order.setTablename("xiaochixinxi");
            order.setUserid(userId);
            order.setGoodid(dish.getId());
            order.setGoodname(dish.getXiaochimingcheng());
            order.setPicture(dish.getMeishitupian());
            order.setBuynumber(line.getBuynumber());
            order.setPrice(unitPrice.floatValue());
            order.setDiscountprice(unitPrice.floatValue());
            order.setTotal(lineTotal.floatValue());
            order.setDiscounttotal(lineTotal.floatValue());
            order.setType(1);
            order.setStatus("未支付");
            order.setAddress(snapshot);
            orders.add(order);
        }
        // DB has UNIQUE(orderid). One order row per dish, all rows share the same request prefix.
        for (OrdersEntity order : orders) {
            if (!ordersService.insert(order)) throw new IllegalStateException("保存订单失败 / Не удалось сохранить заказ");
        }
        for (Long cartId : cartIds) {
            if (!cartService.deleteById(cartId)) throw new IllegalStateException("更新购物车失败 / Не удалось обновить корзину");
        }
        Map<String, Object> result = new HashMap<String, Object>();
        result.put("orderId", firstOrderId);
        result.put("count", orders.size());
        result.put("subtotal", subtotal);
        result.put("deliveryFee", null); // No delivery fee integration yet.
        result.put("status", "未支付");
        result.put("alreadySubmitted", false);
        return result;
    }
}
