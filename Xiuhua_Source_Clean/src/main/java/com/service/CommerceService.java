package com.service;

import com.entity.dto.CheckoutRequest;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import javax.sql.DataSource;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.*;

/** All writes participate in the service transaction configured in spring-mybatis.xml. */
@Service
public class CommerceService {
    private static final int[] TIERS = {0,5000,30000,60000,90000};
    private static final int[] ONLINE = {10,10,10,15,20};
    private final JdbcTemplate db;
    @Autowired public CommerceService(DataSource source) { db = new JdbcTemplate(source); }

    private static boolean trial() { return "qa".equals(System.getenv("XIUHUA_ENV")); }
    private static boolean pointsEnabled() {
        return trial() && "true".equals(System.getenv("XIUHUA_TRIAL_POINTS"));
    }

    private static BigDecimal setting(String key) {
        String value = System.getenv("XIUHUA_TRIAL_"+key);
        if (value==null || !value.matches("[0-9]{1,7}(\\.[0-9]{1,2})?"))
            throw new IllegalStateException("Invalid test tariff");
        return new BigDecimal(value);
    }

    public BigDecimal quote(String mode, String destination, BigDecimal subtotal) {
        if ("pickup".equals(mode)) return BigDecimal.ZERO;
        if (!"delivery".equals(mode)) throw new IllegalArgumentException("Invalid mode");
        if (!trial()) return null;
        String zone = System.getenv("XIUHUA_TRIAL_ZONE");
        if (zone==null || zone.trim().isEmpty()) return null;
        if (destination==null || !destination.startsWith(zone) || subtotal.compareTo(setting("MIN"))<0)
            throw new IllegalArgumentException("请核对配送范围和起送金额 / Проверьте зону и минимальную сумму");
        return subtotal.compareTo(setting("FREE"))>=0 ? BigDecimal.ZERO : setting("FEE");
    }

    public Map<String,Object> findQuote(CheckoutRequest request,long user) {
        String address = null;
        if ("delivery".equals(request.getMode())) {
            List<String> rows = db.queryForList("SELECT address FROM address WHERE userid=? AND id=?",
                String.class,user,request.getAddressId());
            if (rows.size()!=1) throw new IllegalArgumentException();
            address = rows.get(0);
        }
        if (request.getItems()==null || request.getItems().isEmpty() || request.getItems().size()>30)
            throw new IllegalArgumentException();
        BigDecimal subtotal = BigDecimal.ZERO;
        Set<Long> seen = new HashSet<>();
        for (CheckoutRequest.Line line : request.getItems()) {
            if (line==null || line.getGoodid()==null || !seen.add(line.getGoodid()) ||
                !"xiaochixinxi".equals(line.getTablename()) || line.getBuynumber()==null ||
                line.getBuynumber()<1 || line.getBuynumber()>99) throw new IllegalArgumentException();
            List<BigDecimal> prices = db.queryForList("SELECT price FROM xiaochixinxi WHERE id=? AND price>=0",
                BigDecimal.class,line.getGoodid());
            if (prices.size()!=1) throw new IllegalArgumentException();
            subtotal = subtotal.add(prices.get(0).multiply(BigDecimal.valueOf(line.getBuynumber())));
        }
        BigDecimal fee = quote(request.getMode(),address,subtotal);
        Map<String,Object> result = new LinkedHashMap<>();
        result.put("subtotal",subtotal);
        result.put("deliveryFee",fee);
        result.put("total",fee==null ? null : subtotal.add(fee));
        return result;
    }

    static int level(BigDecimal spend) {
        int i=0;
        while(i+1<TIERS.length && spend.compareTo(BigDecimal.valueOf(TIERS[i+1]))>=0) i++;
        return i;
    }

    static long award(BigDecimal amount,int rate) {
        return amount.multiply(BigDecimal.valueOf(rate)).movePointLeft(2)
            .setScale(0,RoundingMode.DOWN).longValueExact();
    }

    public Map<String,Object> findSummary(long user) {
        Map<String,Object> result = new LinkedHashMap<>();
        result.put("enabled",pointsEnabled());
        BigDecimal spend = BigDecimal.ZERO;
        long points = 0;
        if (pointsEnabled()) {
            Map<String,Object> row = db.queryForMap("SELECT COALESCE(SUM(net_food),0) AS spend,"+
                "COALESCE(SUM(points),0) AS balance FROM xiuhua_points WHERE user_id=?",user);
            spend = (BigDecimal)row.get("spend");
            points = ((Number)row.get("balance")).longValue();
        }
        int tier=level(spend);
        BigDecimal next=tier==TIERS.length-1 ? null : BigDecimal.valueOf(TIERS[tier+1]);
        result.put("level",tier);
        result.put("next",next);
        result.put("remaining",next==null ? BigDecimal.ZERO : next.subtract(spend));
        result.put("points",points);
        result.put("spend",spend);
        return result;
    }

    private Map<String,Object> lockedOrder(String prefix) {
        return db.queryForMap("SELECT * FROM xiuhua_orders WHERE order_prefix=? FOR UPDATE",prefix);
    }

    // Same lock order for completion and refunds. Lock the owner before reading the tier,
    // including two different orders completed at the same time.
    private int lockTier(long user) {
        db.queryForObject("SELECT id FROM yonghu WHERE id=? FOR UPDATE",Long.class,user);
        List<BigDecimal> rows=db.queryForList("SELECT net_food FROM xiuhua_points WHERE user_id=? FOR UPDATE",
            BigDecimal.class,user);
        BigDecimal spend=BigDecimal.ZERO;
        for (BigDecimal row:rows) spend=spend.add(row);
        return level(spend);
    }

    private void points(String event,String prefix,long owner,BigDecimal food,int rate,long delta) {
        db.update("INSERT INTO xiuhua_points(event_id,order_prefix,user_id,net_food,rate_percent,points) "+
            "VALUES(?,?,?,?,?,?)",event,prefix,owner,food,rate,delta);
    }

    public void completed(String prefix) {
        if (!pointsEnabled()) return;
        Map<String,Object> order=lockedOrder(prefix);
        if (!"已完成".equals(order.get("status")) || !"paid".equals(order.get("payment_status"))) return;
        long user=((Number)order.get("user_id")).longValue();
        int rate=ONLINE[lockTier(user)];
        String event=db.queryForObject("SELECT event_id FROM xiuhua_financial_events WHERE order_prefix=? "+
            "AND event_id LIKE 'pay:%' FOR UPDATE",String.class,prefix);
        if (!db.queryForList("SELECT event_id FROM xiuhua_points WHERE event_id=? FOR UPDATE",event).isEmpty()) return;
        BigDecimal food=(BigDecimal)order.get("subtotal");
        points(event,prefix,user,food,rate,award(food,rate));
    }

    private boolean record(String id,String prefix,BigDecimal food,BigDecimal fee) {
        if (!db.queryForList("SELECT event_id FROM xiuhua_financial_events WHERE event_id=? FOR UPDATE",id).isEmpty())
            return false;
        db.update("INSERT INTO xiuhua_financial_events(event_id,order_prefix,food,delivery) VALUES(?,?,?,?)",
            id,prefix,food,fee);
        return true;
    }

    /** Commit a durable intent before contacting the sandbox. Cancellation uses this same order lock. */
    public String reservePayment(String prefix,Long user,BigDecimal total) {
        Map<String,Object> order=lockedOrder(prefix);
        BigDecimal fee=(BigDecimal)order.get("delivery_fee");
        if (!user.equals(order.get("user_id")) || !"prepaid".equals(order.get("payment_mode")) ||
            !"unpaid".equals(order.get("payment_status")) || !"未支付".equals(order.get("status")) ||
            fee==null || total.compareTo(fee.add((BigDecimal)order.get("subtotal")))!=0)
            throw new IllegalStateException();
        List<Map<String,Object>> rows=db.queryForList(
            "SELECT * FROM xiuhua_payment_attempts WHERE order_prefix=? FOR UPDATE",prefix);
        String key=UUID.randomUUID().toString();
        if (rows.isEmpty()) {
            db.update("INSERT INTO xiuhua_payment_attempts (order_prefix,user_id,amount,status,idempotence_key) "+
                "VALUES (?,?,?,'creating',?)",prefix,user,total,key);
        } else {
            Map<String,Object> row=rows.get(0);
            if (!user.equals(row.get("user_id")) || total.compareTo((BigDecimal)row.get("amount"))!=0)
                throw new IllegalStateException();
            if ("creating".equals(row.get("status"))) return (String)row.get("idempotence_key");
            if (!"canceled".equals(row.get("status"))) throw new IllegalStateException();
            db.update("UPDATE xiuhua_payment_attempts SET payment_id=NULL,confirmation_url=NULL,"+
                "idempotence_key=?,status='creating' WHERE order_prefix=?",key,prefix);
        }
        return key;
    }

    // Only the server's verified GET handler may mark an attempt successful.
    public void verified(String prefix,String paymentId,String state) {
        lockedOrder(prefix);
        db.update("UPDATE xiuhua_payment_attempts SET status=? WHERE order_prefix=? AND payment_id=? "+
            "AND status<>'succeeded'",state,prefix,paymentId);
        if ("succeeded".equals(state)) reconcile(prefix,paymentId);
    }

    public void reconcileTrial(String prefix) {
        if (!trial()) throw new IllegalStateException();
        reconcile(prefix,null);
    }

    private void reconcile(String prefix,String expectedId) {
        Map<String,Object> order=lockedOrder(prefix);
        Map<String,Object> pay=db.queryForMap("SELECT * FROM xiuhua_payment_attempts WHERE order_prefix=? FOR UPDATE",prefix);
        String id=(String)pay.get("payment_id");
        BigDecimal food=(BigDecimal)order.get("subtotal"), fee=(BigDecimal)order.get("delivery_fee");
        if (id==null || (expectedId!=null && !expectedId.equals(id)) || !"succeeded".equals(pay.get("status")) ||
            !"prepaid".equals(order.get("payment_mode")) || "已取消".equals(order.get("status")) ||
            !pay.get("user_id").equals(order.get("user_id")) || fee==null || fee.signum()<0 || food.signum()<=0 ||
            food.add(fee).compareTo((BigDecimal)pay.get("amount"))!=0) throw new IllegalStateException();
        Map<String,Object> check=db.queryForMap("SELECT COUNT(*) AS n, SUM(total) AS amount FROM orders "+
            "WHERE order_prefix=? AND userid=? AND price*buynumber=total",prefix,order.get("user_id"));
        if (((Number)check.get("n")).intValue()!=((Number)order.get("line_count")).intValue() ||
            food.compareTo((BigDecimal)check.get("amount"))!=0) throw new IllegalStateException();
        if (record("pay:"+id,prefix,food,fee)) {
            if (db.update("UPDATE xiuhua_orders SET payment_status='paid' WHERE order_prefix=? AND payment_status='unpaid'",
                prefix)!=1) throw new IllegalStateException();
        }
        // Only the isolated QA schema receives simulated refund confirmations.
        if (!trial()) return;
        for (Map<String,Object> refund : db.queryForList("SELECT * FROM xiuhua_refunds WHERE payment_id=? "+
                "AND status='succeeded' ORDER BY created_at,refund_id FOR UPDATE",id)) {
            BigDecimal part=(BigDecimal)refund.get("food"), shipping=(BigDecimal)refund.get("delivery");
            String key="refund:"+refund.get("refund_id");
            if (!"RUB".equals(refund.get("currency")) || part.signum()<0 || shipping.signum()<0 ||
                part.add(shipping).signum()==0) throw new IllegalStateException();
            if (!record(key,prefix,part.negate(),shipping.negate())) continue;
            Map<String,Object> net=db.queryForMap("SELECT SUM(food) AS food,SUM(delivery) AS fee "+
                "FROM xiuhua_financial_events WHERE order_prefix=?",prefix);
            BigDecimal left=(BigDecimal)net.get("food"), freight=(BigDecimal)net.get("fee");
            boolean full=left.add(freight).signum()==0;
            // A refund during dispatch needs operator review. Keep the confirmation for a later replay.
            if ("配送中".equals(order.get("status"))) throw new IllegalStateException();
            if (left.signum()<0 || freight.signum()<0 || (!full && !"已完成".equals(order.get("status"))))
                throw new IllegalStateException();
            db.update("UPDATE xiuhua_orders SET payment_status=? WHERE order_prefix=?",
                full?"refunded":"partially_refunded",prefix);
            if (pointsEnabled() && part.signum()>0 && "已完成".equals(order.get("status"))) {
                long user=((Number)order.get("user_id")).longValue();
                lockTier(user);
                List<Integer> rates=db.queryForList("SELECT rate_percent FROM xiuhua_points WHERE event_id=? FOR UPDATE",
                    Integer.class,"pay:"+id);
                if (!rates.isEmpty()) {
                    int rate=rates.get(0);
                    points(key,prefix,user,part.negate(),rate,award(left,rate)-award(left.add(part),rate));
                }
            }
        }
    }
}
