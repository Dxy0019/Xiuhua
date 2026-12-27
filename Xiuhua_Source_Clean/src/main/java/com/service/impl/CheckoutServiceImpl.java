package com.service.impl;

import com.entity.dto.CheckoutRequest;
import com.service.CheckoutService;
import com.service.CommerceService;
import com.service.LegalService;
import java.math.BigDecimal;
import com.service.CheckoutQuote;
import com.utils.RussianPhone;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.Arrays;
import java.util.Base64;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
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
    public static final class CheckoutQuoteChanged extends OrderConflict {
        public CheckoutQuoteChanged() {
            super("菜品、配送信息或费用已变动，请重新核对后提交 / Состав заказа, условия доставки или цена изменились. Проверьте заказ ещё раз");
        }
    }

    private final JdbcTemplate db;
    private final CommerceService commerce;
    private final LegalService legal;

    @Autowired public CheckoutServiceImpl(DataSource source, CommerceService commerce, LegalService legal) {
        this.db = new JdbcTemplate(source);
        this.commerce = commerce;
        this.legal = legal;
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
        LegalService.Offer offer = new LegalService.Offer(request.getOfferVersion(), request.getLegalLanguage());
        String requestId = required(request.getRequestId(), 36, "订单请求编号无效 / Некорректный запрос").replace("-", "");
        if (!requestId.matches("[a-fA-F0-9]{32}"))
            throw new IllegalArgumentException("订单请求编号无效 / Некорректный запрос");
        String mode = request.getMode();
        boolean delivery = "delivery".equals(mode);
        String payment = request.getPaymentMode() == null ? "offline" : request.getPaymentMode();
        if (!"offline".equals(payment) && !"prepaid".equals(payment))
            throw new IllegalArgumentException("支付方式无效 / Некорректный способ оплаты");
        List<CheckoutRequest.Line> items=CheckoutQuote.validatedItems(request);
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

        // Replays return the original receipt above, even if price or stock changed since commit.
        CheckoutQuote quote=new CheckoutQuote(db,commerce,request,userId,items,true);
        if (!quote.quoteId.equals(request.getQuoteId()))
            throw new CheckoutQuoteChanged();
        String name=required(quote.name,80,"请填写姓名 / Укажите имя");
        String phone=RussianPhone.normalize(quote.phone);
        String destination=quote.destination;
        String snapshot=(delivery?"外卖 / Доставка":"自取 / Самовывоз")+" | "+name+" | "+phone
                +(delivery?" | "+destination:"")+(delivery && request.isNoIntercom()?" | Не звонить в домофон":"");

        BigDecimal subtotal=quote.subtotal, fee=quote.deliveryFee;
        if (delivery && fee==null && "prepaid".equals(payment))
            throw new OrderConflict("待确认配送费 / Требуется расчёт доставки");
        int index=0;
        for (CheckoutRequest.Line line : items) {
            long dishId=line.getGoodid();
            int quantity=line.getBuynumber();
            BigDecimal price=quote.price(dishId);
            BigDecimal total=price.multiply(BigDecimal.valueOf(quantity));
            boolean reserve=quote.tracksStock(dishId);
            if (reserve && db.update("UPDATE xiuhua_stock SET available=available-? WHERE dish_id=? AND available>=?",
                                     quantity,dishId,quantity)!=1)
                throw new OrderConflict("菜品库存不足 / Недостаточно порций");
            if (line.getCartId()!=null && db.update("DELETE FROM cart WHERE id=? AND userid=? AND goodid=? "+
                    "AND tablename='xiaochixinxi' AND buynumber=?",line.getCartId(),userId,dishId,quantity)!=1)
                throw new OrderConflict("购物车已更新，请刷新 / Обновите корзину");
            db.update("INSERT INTO orders(order_prefix,orderid,userid,goodid,goodname,picture,buynumber,price,"+
                      "discountprice,total,discounttotal,type,status,address,tablename,stock_reserved) "+
                      "VALUES(?,?,?,?,?,?,?,?,?,?,?,1,'未支付',?,'xiaochixinxi',?)",
                      prefix,prefix+String.format(Locale.ROOT,"%02d",++index),userId,dishId,quote.dishName(dishId),
                      quote.picture(dishId),quantity,price,price,total,total,snapshot,reserve);
        }
        db.update("UPDATE xiuhua_orders SET recipient=?,phone=?,destination=?,no_intercom=?,subtotal=?,delivery_fee=?,"+
                  "line_count=?,status='未支付',delivery_status=? WHERE order_prefix=?",
                  name,phone,destination,delivery && request.isNoIntercom(),subtotal,fee,index,delivery?"waiting":"none",prefix);
        db.update("INSERT INTO xiuhua_order_history(order_prefix,actor_type,actor_id,event_type,new_status) "+
                  "VALUES(?,'customer',?,'submit','未支付')",prefix,userId);
        legal.acceptOffer(userId, offer, prefix);
        return receipt(prefix,subtotal,fee,"未支付",index,false);
    }
}
