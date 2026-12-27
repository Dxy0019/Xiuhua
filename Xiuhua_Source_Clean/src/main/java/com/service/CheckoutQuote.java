package com.service;

import com.entity.dto.CheckoutRequest;
import com.entity.dto.CheckoutRequest.Line;
import com.service.impl.OrderConflict;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.ArrayList;
import java.util.Base64;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springframework.jdbc.core.JdbcTemplate;

/** One pricing rule for the preview and the locked checkout. No client-supplied prices. */
public final class CheckoutQuote {
    public static final int MAX_LINES=30;
    public final String name,phone,destination,quoteId;
    public final BigDecimal subtotal,deliveryFee;
    private final List<Map<String,Object>> lines=new ArrayList<>();
    private final Map<Long,Long> stock=new HashMap<>();
    private final Map<Long,Map<String,Object>> catalog=new HashMap<>();

    public static List<Line> validatedItems(CheckoutRequest request) {
        if (request==null || (!"delivery".equals(request.getMode()) && !"pickup".equals(request.getMode())))
            throw new IllegalArgumentException("配送方式无效 / Проверьте способ получения");
        if (request.getItems()==null || request.getItems().isEmpty() || request.getItems().size()>MAX_LINES)
            throw new IllegalArgumentException("每笔订单限 1–30 种菜品，请返回购物车调整 / В заказе должно быть от 1 до 30 разных блюд. Измените корзину");
        List<Line> items=new ArrayList<>(request.getItems());
        Set<Long> goods=new HashSet<>(), carts=new HashSet<>();
        for (Line line:items) {
            if (line==null || !"xiaochixinxi".equals(line.getTablename()) || line.getGoodid()==null
                    || line.getGoodid()<=0 || (line.getCartId()!=null && line.getCartId()<=0)
                    || line.getBuynumber()==null || line.getBuynumber()<1 || line.getBuynumber()>99
                    || !goods.add(line.getGoodid()) || (line.getCartId()!=null && !carts.add(line.getCartId())))
                throw new IllegalArgumentException("购物车商品无效 / Проверьте товары в корзине");
        }
        items.sort(Comparator.comparing(Line::getGoodid));
        return items;
    }

    private static void append(StringBuilder out,Object... values) {
        for (Object field:values) {
            if (field==null) out.append("-:");
            else out.append(field.toString().length()).append(':').append(field);
        }
    }

    private static String version(StringBuilder text) {
        try {
            byte[] digest=MessageDigest.getInstance("SHA-256").digest(text.toString().getBytes(StandardCharsets.UTF_8));
            return Base64.getUrlEncoder().withoutPadding().encodeToString(digest);
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException(ex);
        }
    }

    public CheckoutQuote(JdbcTemplate db,CommerceService commerce,CheckoutRequest request,
                         long user,List<Line> items,boolean lock) {
        boolean delivery="delivery".equals(request.getMode());
        String suffix=lock?" FOR UPDATE":"";
        if (delivery) {
            List<Map<String,Object>> addresses=db.queryForList(
                "SELECT name,phone,address FROM address WHERE userid=? AND id=?"+suffix,user,request.getAddressId());
            if (addresses.size()!=1) throw new IllegalArgumentException("收货地址无效 / Адрес недоступен");
            Map<String,Object> address=addresses.get(0);
            name=(String)address.get("name");
            phone=(String)address.get("phone");
            destination=((String)address.get("address")).trim();
            if (destination.isEmpty() || destination.length()>200 || destination.contains("\n") || destination.contains("\r"))
                throw new IllegalArgumentException("请核对收货地址 / Проверьте адрес");
        } else {
            name=request.getName();
            phone=request.getPhone();
            destination="";
        }
        StringBuilder signature=new StringBuilder();
        append(signature,user,request.getMode());
        if (delivery) append(signature,request.getAddressId(),name,phone,destination);
        Object[] ids=items.stream().map(Line::getGoodid).toArray();
        String in=" IN ("+String.join(",",Collections.nCopies(ids.length,"?"))+")";
        List<Map<String,Object>> dishes=db.queryForList(
            "SELECT id,price,xiaochimingcheng,russianname,meishitupian FROM dishes WHERE id"+in+
            " ORDER BY id"+suffix,ids);
        if (dishes.size()!=items.size()) throw new IllegalArgumentException(
            "菜品已下架，请返回购物车调整 / Блюдо недоступно. Измените корзину");
        for (Map<String,Object> row:db.queryForList(
                "SELECT dish_id,available FROM xiuhua_stock WHERE dish_id"+in+" ORDER BY dish_id"+suffix,ids))
            stock.put(((Number)row.get("dish_id")).longValue(),((Number)row.get("available")).longValue());

        BigDecimal sum=BigDecimal.ZERO;
        for (int i=0;i<items.size();i++) {
            Line item=items.get(i);
            long id=item.getGoodid();
            int quantity=item.getBuynumber();
            Map<String,Object> dish=dishes.get(i);
            BigDecimal price=(BigDecimal)dish.get("price");
            if (((Number)dish.get("id")).longValue()!=id || price==null || price.signum()<0)
                throw new IllegalArgumentException("菜品价格无效 / Цена недоступна");
            if (tracksStock(id) && stock.get(id)<quantity)
                throw new OrderConflict("菜品库存不足，请返回购物车调整 / Недостаточно порций. Измените корзину");
            price=price.setScale(2,RoundingMode.UNNECESSARY);
            BigDecimal total=price.multiply(BigDecimal.valueOf(quantity));
            sum=sum.add(total);
            catalog.put(id,dish);
            Map<String,Object> line=new LinkedHashMap<>();
            line.put("goodid",id);
            line.put("goodname",dish.get("xiaochimingcheng"));
            line.put("ruName",dish.get("russianname"));
            line.put("buynumber",quantity);
            line.put("price",price);
            line.put("total",total);
            lines.add(line);
            append(signature,id,quantity,price.toPlainString(),line.get("goodname"),line.get("ruName"));
        }
        if (sum.compareTo(BigDecimal.valueOf(10000000))>0)
            throw new IllegalArgumentException("订单金额超出限制 / Превышен лимит суммы");
        subtotal=sum;
        deliveryFee=commerce.quote(request.getMode(),destination,subtotal);
        append(signature,deliveryFee==null?null:deliveryFee.setScale(2,RoundingMode.UNNECESSARY).toPlainString());
        quoteId=version(signature);
    }

    public boolean tracksStock(long id) { return stock.containsKey(id); }
    public BigDecimal price(long id) { return (BigDecimal)catalog.get(id).get("price"); }
    public String picture(long id) { return (String)catalog.get(id).get("meishitupian"); }
    public String dishName(long id) { return (String)catalog.get(id).get("xiaochimingcheng"); }

    public Map<String,Object> response() {
        Map<String,Object> result=new LinkedHashMap<>();
        result.put("quoteId",quoteId);
        result.put("lines",lines);
        result.put("subtotal",subtotal);
        result.put("deliveryFee",deliveryFee);
        result.put("total",deliveryFee==null?null:subtotal.add(deliveryFee));
        return result;
    }
}
