package com.controller;

import com.annotation.IgnoreAuth;
import com.baomidou.mybatisplus.mapper.EntityWrapper;
import com.entity.OrdersEntity;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.service.OrdersService;
import com.utils.R;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestMethod;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import javax.annotation.PostConstruct;
import javax.servlet.http.HttpServletRequest;
import javax.sql.DataSource;
import java.io.*;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.*;

/**
 * V13 SANDBOX-ONLY YooKassa redirect checkout.
 * Rejects live-store replies. Configure ONLY test-store credentials: the API
 * cannot know a credential is live until after the first create response.
 * Separate payment ledger: orders.status remains the restaurant workflow state.
 * This is a preparatory test integration, NOT a production checkout.
 */
@RestController
@RequestMapping("/payments/yookassa")
public class YooKassaTestController {
    private static final String API = "https://api.yookassa.ru/v3/payments";
    private static final String LINE_REGEX = "(?i)XH[0-9a-f]{32}[0-9]{2}";
    private final ObjectMapper json = new ObjectMapper();
    @Autowired private DataSource dataSource;
    @Autowired private com.service.CommerceService commerce;
    @Autowired private OrdersService ordersService;
    private JdbcTemplate db;

    @PostConstruct public void init() { db = new JdbcTemplate(dataSource); }

    private static String env(String name) {
        String s = System.getenv(name);
        return s == null ? "" : s.trim();
    }

    private void requireEnabled() {
        if (!"true".equalsIgnoreCase(env("XIUHUA_YOOKASSA_TEST_ONLY")))
            throw new IllegalStateException("测试支付未启用 / Тестовая оплата отключена");
        if (env("XIUHUA_YOOKASSA_SHOP_ID").isEmpty() || env("XIUHUA_YOOKASSA_SECRET_KEY").isEmpty())
            throw new IllegalStateException("请在 Docker 环境变量中配置测试 ShopID 和 Secret Key");
        String site = env("XIUHUA_PUBLIC_BASE_URL");
        if (!(site.startsWith("https://") || site.startsWith("http://localhost:") || site.startsWith("http://127.0.0.1:"))
                || site.contains("?") || site.contains("#") || site.endsWith("/"))
            throw new IllegalStateException("请配置有效的 XIUHUA_PUBLIC_BASE_URL");
    }

    private Long loggedCustomer(HttpServletRequest request) {
        Object uid = request.getAttribute("userId");
        if (!"yonghu".equals(request.getAttribute("tableName")) || !(uid instanceof Long))
            return null;
        return (Long)uid;
    }

    private String prefix(String orderId) {
        if (orderId == null || !orderId.matches(LINE_REGEX)) throw new IllegalArgumentException("订单编号无效");
        return orderId.substring(0, orderId.length() - 2).toUpperCase(Locale.ROOT);
    }

    private BigDecimal expectedTotal(String prefix, Long userId) {
        List<OrdersEntity> lines = ordersService.selectList(new EntityWrapper<OrdersEntity>().like("orderid", prefix));
        if (lines == null || lines.isEmpty() || lines.size() > 30) throw new IllegalArgumentException("找不到订单");
        BigDecimal total = BigDecimal.ZERO;
        HashSet<String> ids = new HashSet<String>();
        for (OrdersEntity line : lines) {
            String id = line.getOrderid();
            if (id == null || !id.matches(LINE_REGEX) || !id.toUpperCase(Locale.ROOT).startsWith(prefix)
                    || !userId.equals(line.getUserid()) || !ids.add(id)
                    || line.getBuynumber() == null || line.getBuynumber() < 1
                    || line.getPrice() == null || line.getPrice().signum() <= 0
                    || "已取消".equals(line.getStatus()))
                throw new IllegalArgumentException("订单资料不一致或已取消，请联系餐厅");
            total = total.add(line.getPrice().setScale(2, RoundingMode.UNNECESSARY)
                    .multiply(BigDecimal.valueOf(line.getBuynumber())));
        }
        List<Map<String,Object>> headers=db.queryForList(
                "SELECT subtotal,delivery_fee,line_count FROM xiuhua_orders WHERE order_prefix=? AND user_id=? "+
                "AND payment_mode='prepaid' AND status<>'已取消' AND payment_status IN ('paid','unpaid')",
                prefix,userId);
        if (headers.size()!=1 || headers.get(0).get("delivery_fee")==null ||
                !equalMoney(headers.get(0).get("subtotal"),total) ||
                ((Number)headers.get(0).get("line_count")).intValue()!=lines.size())
            throw new IllegalArgumentException("订单不可支付");
        total=total.add((BigDecimal)headers.get(0).get("delivery_fee"));
        if (total.compareTo(BigDecimal.ZERO) <= 0 || total.compareTo(new BigDecimal("1000000.00")) > 0)
            throw new IllegalArgumentException("订单金额无效");
        return total.setScale(2, RoundingMode.HALF_UP);
    }

    private Map<String,Object> ledger(String prefix) {
        List<Map<String,Object>> found = db.queryForList("SELECT * FROM xiuhua_payment_attempts WHERE order_prefix=?", prefix);
        return found.isEmpty() ? null : found.get(0);
    }

    private static boolean equalMoney(Object object, BigDecimal expected) {
        try { return object != null && new BigDecimal(object.toString()).compareTo(expected) == 0; }
        catch (Exception e) { return false; }
    }

    static String verifyReply(JsonNode payment,String paymentId,String prefix,BigDecimal expected,String shop)
            throws IOException {
        if (!payment.path("test").booleanValue()) throw new IOException("拒绝非测试商店付款");
        if (shop.isEmpty() || !shop.equals(payment.path("recipient").path("account_id").asText())
                || !paymentId.equals(payment.path("id").asText())
                || !prefix.equals(payment.path("metadata").path("xiuhua_order").asText())
                || !"RUB".equals(payment.path("amount").path("currency").asText())
                || !equalMoney(payment.path("amount").path("value").asText(), expected))
            throw new IOException("付款编号、订单或金额不一致");
        String state = payment.path("status").asText();
        if (!("pending".equals(state) || "succeeded".equals(state) || "canceled".equals(state)
                || "waiting_for_capture".equals(state))) throw new IOException("未知支付状态");
        if ("succeeded".equals(state) && !payment.path("paid").booleanValue())
            throw new IOException("Payment not confirmed");
        return state;
    }

    /** Strictly confirm payment against YooKassa API, never trust browser or incoming webhook JSON. */
    private synchronized Map<String,Object> synchronizePayment(String prefix, Map<String,Object> row) throws IOException {
        if (row == null || row.get("payment_id") == null) return row;
        String paymentId = String.valueOf(row.get("payment_id"));
        JsonNode payment = call("GET", API + "/" + paymentId, null, null);
        String state=verifyReply(payment,paymentId,prefix,new BigDecimal(row.get("amount").toString()),
                env("XIUHUA_YOOKASSA_SHOP_ID"));
        commerce.verified(prefix,paymentId,state);
        return ledger(prefix);
    }

    @RequestMapping(value="/create",method=RequestMethod.POST,produces="application/json;charset=UTF-8")
    public synchronized R create(@RequestBody Map<String,String> input, HttpServletRequest request) {
        Long user = loggedCustomer(request);
        if (user == null) return R.error(401,"请登录顾客账号 / Авторизуйтесь");
        try {
            requireEnabled();
            String prefix = prefix(input == null ? null : input.get("orderId"));
            BigDecimal amount = expectedTotal(prefix, user);
            Map<String,Object> row = ledger(prefix);
            if (row != null && !user.equals(((Number)row.get("user_id")).longValue()))
                return R.error(403,"订单不属于当前用户");
            if (row != null && !equalMoney(row.get("amount"), amount))
                return R.error(409,"订单金额已改变，不能继续此付款");
            if (row != null && "succeeded".equals(String.valueOf(row.get("status"))))
                return R.ok().put("data", Collections.singletonMap("status","succeeded"));
            if (row != null && row.get("payment_id") != null) {
                row = synchronizePayment(prefix,row);
                if ("succeeded".equals(String.valueOf(row.get("status"))))
                    return R.ok().put("data", Collections.singletonMap("status","succeeded"));
                if (!"canceled".equals(String.valueOf(row.get("status")))) {
                    Map<String,Object> result = new HashMap<String,Object>();
                    result.put("status",String.valueOf(row.get("status")));
                    result.put("confirmationUrl",row.get("confirmation_url"));
                    return R.ok().put("data",result);
                }
            }
            String idem=commerce.reservePayment(prefix,user,amount);
            Map<String,Object> payload = new LinkedHashMap<String,Object>();
            Map<String,Object> money = new LinkedHashMap<String,Object>();
            money.put("value",amount.toPlainString()); money.put("currency","RUB");
            payload.put("amount",money);
            payload.put("capture",true);
            Map<String,Object> confirmation = new HashMap<String,Object>();
            confirmation.put("type","redirect");
            confirmation.put("return_url",env("XIUHUA_PUBLIC_BASE_URL")
                    + "/xiuhua/front/pages/order/confirm.jsp?paymentReturn=1&orderId=" + prefix + "01");
            payload.put("confirmation",confirmation);
            payload.put("description","Xiuhua Restaurant TEST " + prefix.substring(0,Math.min(prefix.length(),20)));
            payload.put("metadata",Collections.singletonMap("xiuhua_order",prefix));
            JsonNode created = call("POST",API,json.writeValueAsString(payload),idem);

            String paymentId = created.path("id").asText();
            verifyReply(created,paymentId,prefix,amount,env("XIUHUA_YOOKASSA_SHOP_ID"));
            String url = created.path("confirmation").path("confirmation_url").asText();
            if (!paymentId.matches("[0-9a-zA-Z-]{20,80}") || !url.startsWith("https://"))
                throw new IOException("支付平台返回数据无效");
            if (db.update("UPDATE xiuhua_payment_attempts SET payment_id=?,confirmation_url=?,status='pending' "+
                    "WHERE order_prefix=? AND idempotence_key=? AND status='creating'",
                    paymentId,url,prefix,idem)!=1) throw new IOException("Payment state changed");
            Map<String,Object> result = new HashMap<String,Object>();
            result.put("status","pending");
            result.put("confirmationUrl",url);
            result.put("test",true);
            result.put("amount",amount.toPlainString());
            return R.ok().put("data",result);
        } catch (IllegalArgumentException ex) { return R.error(400,ex.getMessage()); }
        catch (Exception ex) { return R.error(503,"测试支付服务暂不可用，请检查服务器配置和日志"); }
    }

    @RequestMapping(value="/status",method=RequestMethod.GET,produces="application/json;charset=UTF-8")
    public R status(@RequestParam("orderId") String orderId, HttpServletRequest request) {
        Long user = loggedCustomer(request);
        if (user == null) return R.error(401,"请先登录");
        try {
            requireEnabled();
            String prefix = prefix(orderId);
            expectedTotal(prefix,user);
            Map<String,Object> row = ledger(prefix);
            if (row == null || !user.equals(((Number)row.get("user_id")).longValue()))
                return R.ok().put("data",Collections.singletonMap("status","not_started"));
            row = synchronizePayment(prefix,row);
            Map<String,Object> result = new HashMap<String,Object>();
            result.put("status",row.get("status"));
            result.put("test",true);
            result.put("amount",row.get("amount").toString());
            return R.ok().put("data",result);
        } catch (IllegalArgumentException ex) {return R.error(400,ex.getMessage());}
        catch (Exception ex) {return R.error(503,"暂时无法验证支付状态，请稍后刷新");}
    }

    @IgnoreAuth
    @RequestMapping(value="/notify",method=RequestMethod.POST,consumes=MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<String> notify(@RequestBody String body) {
        // Public endpoint is intentionally guarded by GET /payments/{id} API verification.
        // Never blindly trust an incoming paid:true, status or user-supplied payload.
        try {
            requireEnabled();
            JsonNode message = json.readTree(body);
            String paymentId = message.path("object").path("id").asText("");
            if (!paymentId.matches("[0-9a-zA-Z-]{20,80}")) return ResponseEntity.badRequest().body("invalid payment id");
            List<Map<String,Object>> rows = db.queryForList(
                "SELECT * FROM xiuhua_payment_attempts WHERE payment_id=?",paymentId);
            if (rows.isEmpty()) return ResponseEntity.status(404).body("payment not found");
            String prefix = String.valueOf(rows.get(0).get("order_prefix"));
            synchronizePayment(prefix,rows.get(0));
            return ResponseEntity.ok("ok"); // HTTP 200 acknowledges a verified notification
        } catch (Exception ex) {return ResponseEntity.status(503).body("payment not verified");}
    }

    private JsonNode call(String method, String endpoint, String jsonPayload, String idempotenceKey) throws IOException {
        String username = env("XIUHUA_YOOKASSA_SHOP_ID");
        String password = env("XIUHUA_YOOKASSA_SECRET_KEY");
        HttpURLConnection conn = (HttpURLConnection)new URL(endpoint).openConnection();
        conn.setInstanceFollowRedirects(false);
        conn.setConnectTimeout(10000);conn.setReadTimeout(15000);
        conn.setRequestMethod(method);conn.setRequestProperty("Accept","application/json");
        String basic = username + ":" + password;
        conn.setRequestProperty("Authorization","Basic " + Base64.getEncoder().encodeToString(basic.getBytes(StandardCharsets.UTF_8)));
        if (idempotenceKey != null) conn.setRequestProperty("Idempotence-Key",idempotenceKey);
        if (jsonPayload != null) {
            conn.setDoOutput(true);conn.setRequestProperty("Content-Type","application/json; charset=utf-8");
            byte[] bytes = jsonPayload.getBytes(StandardCharsets.UTF_8);
            try (OutputStream out=conn.getOutputStream()) {out.write(bytes);}
        }
        try {
            int code=conn.getResponseCode();
            InputStream stream = code>=200 && code<300 ? conn.getInputStream() : conn.getErrorStream();
            if (stream == null) throw new IOException("YooKassa HTTP " + code);
            byte[] bytes;
            try (InputStream in=stream;ByteArrayOutputStream out=new ByteArrayOutputStream()) {
                byte[] buf=new byte[4096];int n;
                while ((n=in.read(buf))!=-1) {
                    if (out.size()+n>100000) throw new IOException("YooKassa response too large");
                    out.write(buf,0,n);
                }
                bytes=out.toByteArray();
            }
            if (code<200||code>=300) throw new IOException("YooKassa HTTP " + code);
            return json.readTree(bytes);
        } finally {conn.disconnect();}
    }
}
