package com.service.impl;

import com.entity.dto.CheckoutRequest;
import com.service.CheckoutService;
import com.service.CommerceService;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Base64;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import javax.sql.DataSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

/**
 * The com.service..* XML transaction covers header, details, reservations,
 * cart deletion, and history. Let every write failure escape to roll back.
 */
@Service("checkoutService")
public class CheckoutServiceImpl implements CheckoutService {
    private final JdbcTemplate db;
    private final CommerceService commerce;

    @Autowired public CheckoutServiceImpl(DataSource source, CommerceService commerce) {
        this.db = new JdbcTemplate(source);
        this.commerce = commerce;
    }

    private String required(String input, int max, String message) {
        String value = input == null ? "" : input.trim();
        if (value.isEmpty() || value.length() > max || value.contains("\n") || value.contains("\r"))
            throw new IllegalArgumentException(message);
        return value;
    }

    private static BigDecimal amount(Map<String,Object> row, String key) {
        return (BigDecimal)row.get(key);
    }

    private static Map<String,Object> receipt(String prefix, BigDecimal subtotal, BigDecimal fee,
                                               String status, int count, boolean duplicate) {
        Map<String,Object> result = new HashMap<>();
        result.put("orderId", prefix+"01");
        result.put("count", count);
        result.put("subtotal", subtotal);
        result.put("deliveryFee", fee);
        result.put("status", status);
        result.put("alreadySubmitted", duplicate);
        return result;
    }

    // Length prefixes distinguish missing, empty, and delimiter-containing text.
    private String fingerprint(CheckoutRequest request, List<CheckoutRequest.Line> items, String payment) {
        StringBuilder text = new StringBuilder();
        for (Object field : Arrays.asList(request.getMode(), payment, request.getAddressId(), request.getName(),
                request.getPhone(), request.isNoIntercom())) {
            if (field == null) text.append("-:");
            else text.append(field.toString().length()).append(':').append(field);
        }
        for (CheckoutRequest.Line line : items)
            text.append(';').append(line.getGoodid()).append(':').append(line.getBuynumber()).append(':').append(line.getCartId());
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(text.toString().getBytes(StandardCharsets.UTF_8));
            return Base64.getEncoder().encodeToString(digest);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    @Override public Map<String,Object> createCheckout(CheckoutRequest request, Long userId) {
        if (request == null || userId == null) throw new IllegalArgumentException("请先登录 / Авторизуйтесь");
        String requestId = required(request.getRequestId(), 36, "订单请求编号无效 / Некорректный запрос").replace("-", "");
        if (!requestId.matches("[a-fA-F0-9]{32}"))
            throw new IllegalArgumentException("订单请求编号无效 / Некорректный запрос");
        if (request.getItems() == null || request.getItems().isEmpty() || request.getItems().size() > 30)
            throw new IllegalArgumentException("请选择 1–30 道菜品 / Выберите от 1 до 30 блюд");
        String mode = request.getMode();
        boolean delivery = "delivery".equals(mode);
        String payment = request.getPaymentMode() == null ? "offline" : request.getPaymentMode();
        if ((!delivery && !"pickup".equals(mode)) || (!"offline".equals(payment) && !"prepaid".equals(payment)))
            throw new IllegalArgumentException("配送或支付方式无效 / Некорректный способ доставки или оплаты");

        List<CheckoutRequest.Line> items = new ArrayList<>(request.getItems());
        Set<Long> goods = new HashSet<>(), carts = new HashSet<>();
        for (CheckoutRequest.Line line : items) {
            if (line == null || !"xiaochixinxi".equals(line.getTablename()) || line.getGoodid() == null
                    || line.getBuynumber() == null || line.getBuynumber() < 1 || line.getBuynumber() > 99
                    || !goods.add(line.getGoodid()) || (line.getCartId()!=null && !carts.add(line.getCartId())))
                throw new IllegalArgumentException("购物车商品无效 / Некорректная позиция корзины");
        }
        // All checkouts acquire dish locks in the same order.
        items.sort(Comparator.comparing(CheckoutRequest.Line::getGoodid));
        String hash = fingerprint(request,items,payment);
        String prefix = "XH"+requestId.toUpperCase(Locale.ROOT);
        // Claim before reading any mutable cart/address rows. A concurrent retry
        // waits for commit, then sees the original receipt under a current read.
        db.update("INSERT INTO xiuhua_orders(order_prefix,user_id,request_hash,mode,payment_mode,status) "+
                  "VALUES(?,?,?,?,?,'creating') ON DUPLICATE KEY UPDATE order_prefix=order_prefix",
                  prefix,userId,hash,mode,payment);
        Map<String,Object> header=db.queryForMap("SELECT * FROM xiuhua_orders WHERE order_prefix=? FOR UPDATE",prefix);
        if (!userId.equals(header.get("user_id")) || !hash.equals(header.get("request_hash")))
            throw new OrderConflict("订单编号已使用，请核对订单 / Номер заказа уже использован");
        if (!"creating".equals(header.get("status")))
            return receipt(prefix,amount(header,"subtotal"),amount(header,"delivery_fee"),
                           (String)header.get("status"),(int)header.get("line_count"),true);

        String name=request.getName(), phone=request.getPhone(), destination="";
        if (delivery) {
            List<Map<String,Object>> addresses=db.queryForList(
                "SELECT name,phone,address FROM address WHERE id=? AND userid=? FOR UPDATE",request.getAddressId(),userId);
            if (addresses.isEmpty()) throw new IllegalArgumentException("收货地址无效 / Адрес недоступен");
            Map<String,Object> address=addresses.get(0);
            name=(String)address.get("name");
            phone=(String)address.get("phone");
            destination=required((String)address.get("address"),200,"收货地址无效 / Проверьте адрес");
        }
        name=required(name,80,"请填写姓名 / Укажите имя");
        phone=required(phone,24,"请填写电话 / Укажите телефон");
        if (!phone.matches("[+0-9 ()-]+") || !phone.replaceAll("[^0-9]", "").matches("(?:7|8)[0-9]{10}"))
            throw new IllegalArgumentException("请输入有效的俄罗斯手机号 / Проверьте номер +7");
        String snapshot=(delivery?"外卖 / Доставка":"自取 / Самовывоз")+" | "+name+" | "+phone
                +(delivery?" | "+destination:"")+(delivery && request.isNoIntercom()?" | Не звонить в домофон":"");

        BigDecimal subtotal=BigDecimal.ZERO;
        int index=0;
        for (CheckoutRequest.Line line : items) {
            long dishId=line.getGoodid();
            int quantity=line.getBuynumber();
            List<Map<String,Object>> dishes=db.queryForList(
                "SELECT price,xiaochimingcheng,meishitupian FROM xiaochixinxi WHERE id=? FOR UPDATE",dishId);
            if (dishes.isEmpty() || amount(dishes.get(0),"price")==null || amount(dishes.get(0),"price").signum()<0)
                throw new IllegalArgumentException("菜品已下架或价格无效 / Блюдо недоступно");
            Map<String,Object> dish=dishes.get(0);
            BigDecimal price=amount(dish,"price").setScale(2,RoundingMode.UNNECESSARY);
            BigDecimal total=price.multiply(BigDecimal.valueOf(quantity));
            subtotal=subtotal.add(total);
            if (subtotal.compareTo(new BigDecimal("10000000"))>0)
                throw new IllegalArgumentException("订单金额超出限制 / Превышен лимит суммы");

            boolean reserve=!db.queryForList("SELECT dish_id FROM xiuhua_stock WHERE dish_id=? FOR UPDATE",dishId).isEmpty();
            if (reserve && db.update("UPDATE xiuhua_stock SET available=available-? WHERE dish_id=? AND available>=?",
                                     quantity,dishId,quantity)!=1)
                throw new OrderConflict("菜品库存不足 / Недостаточно порций");
            if (line.getCartId()!=null && db.update("DELETE FROM cart WHERE id=? AND userid=? AND goodid=? "+
                    "AND tablename='xiaochixinxi' AND buynumber=?",line.getCartId(),userId,dishId,quantity)!=1)
                throw new OrderConflict("购物车已更新，请刷新 / Обновите корзину");
            db.update("INSERT INTO orders(order_prefix,orderid,userid,goodid,goodname,picture,buynumber,price,"+
                      "discountprice,total,discounttotal,type,status,address,tablename,stock_reserved) "+
                      "VALUES(?,?,?,?,?,?,?,?,?,?,?,1,'未支付',?,'xiaochixinxi',?)",
                      prefix,prefix+String.format(Locale.ROOT,"%02d",++index),userId,dishId,dish.get("xiaochimingcheng"),
                      dish.get("meishitupian"),quantity,price,price,total,total,snapshot,reserve);
        }
        BigDecimal fee=delivery?commerce.quote(mode,destination,subtotal):BigDecimal.ZERO;
        if (delivery && fee==null && "prepaid".equals(payment))
            throw new OrderConflict("待确认配送费 / Требуется расчёт доставки");
        db.update("UPDATE xiuhua_orders SET recipient=?,phone=?,destination=?,no_intercom=?,subtotal=?,delivery_fee=?,"+
                  "line_count=?,status='未支付',delivery_status=? WHERE order_prefix=?",
                  name,phone,destination,delivery && request.isNoIntercom(),subtotal,fee,index,delivery?"waiting":"none",prefix);
        db.update("INSERT INTO xiuhua_order_history(order_prefix,actor_type,actor_id,event_type,new_status) "+
                  "VALUES(?,'customer',?,'submit','未支付')",prefix,userId);
        return receipt(prefix,subtotal,fee,"未支付",index,false);
    }
}
