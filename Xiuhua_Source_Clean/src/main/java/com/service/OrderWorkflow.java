package com.service;

import com.service.impl.OrderConflict;
import java.math.BigDecimal;
import com.service.order.OrderRules;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import javax.sql.DataSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

/** One row lock serializes staff transitions and customer cancellation with payment reconciliation. */
@Service
public class OrderWorkflow {
    private final JdbcTemplate db;
    private final CommerceService commerce;

    @Autowired public OrderWorkflow(DataSource source, CommerceService commerce) {
        this.db = new JdbcTemplate(source);
        this.commerce = commerce;
    }

    // Page logical orders before joining the lines. A large order must not
    // be split across pages when the user confirms a whole-order cancellation.
    public Map<String,Object> findCustomerOrders(Long user, String status, int page, int limit) {
        if (user==null || page<1 || page>100000 || limit<1 || limit>30)
            throw new IllegalArgumentException("页码无效 / Проверьте номер страницы");
        String filter=" WHERE o.userid=? ";
        List<Object> args=new java.util.ArrayList<>();
        args.add(user);
        String source=" FROM orders o ";
        if ("已支付".equals(status) || "已退款".equals(status)) {
            // New orders record payment on the header independently of fulfillment.
            // Retain legacy labels only for rows without a verified payment model.
            source+="LEFT JOIN xiuhua_orders p ON p.order_prefix=o.order_prefix AND p.user_id=o.userid ";
            String payment="已支付".equals(status)
                    ? "p.payment_status='paid'" : "p.payment_status IN ('partially_refunded','refunded')";
            filter+=" AND ("+payment+" OR ((p.payment_mode IS NULL OR p.payment_mode='legacy') AND o.status=?)) ";
            args.add(status);
        } else if (status!=null && !status.isEmpty()) {
            filter+=" AND o.status=? ";
            args.add(status);
        }
        String groupKey="COALESCE(o.order_prefix,CONCAT('legacy:',o.id))";
        String grouped="SELECT "+groupKey+" AS group_key,MAX(o.addtime) AS newest"+source+
                filter+" GROUP BY "+groupKey;
        Long count=db.queryForObject("SELECT COUNT(*) FROM ("+grouped+") groups_page",args.toArray(),Long.class);
        args.add(limit);
        args.add((page-1)*limit);
        args.add(user);
        String query="SELECT o.id,o.orderid,o.order_prefix AS orderPrefix,o.goodid,o.goodname,o.picture,"+
                "o.price,o.total,o.buynumber,o.status,o.address,DATE_FORMAT(o.addtime,'%Y-%m-%d %H:%i:%s') AS addtime,"+
                "h.delivery_fee AS deliveryFee,h.mode AS fulfillmentMode,h.payment_mode AS paymentMode,h.payment_status AS paymentStatus,"+
            "h.status AS headerState,EXISTS (SELECT 1 FROM xiuhua_payment_attempts p WHERE p.order_prefix=h.order_prefix "+
            "AND p.status<>'canceled') AS hasAttempt "+
                "FROM ("+grouped+" ORDER BY newest DESC,group_key DESC LIMIT ? OFFSET ?) batch "+
                "JOIN orders o ON batch.group_key="+groupKey+" AND o.userid=? "+
                "LEFT JOIN xiuhua_orders h ON h.order_prefix=o.order_prefix AND h.user_id=o.userid "+
                "ORDER BY batch.newest DESC,batch.group_key DESC,o.orderid";
        Map<String,Object> data=new HashMap<>();
        List<Map<String,Object>> rows=db.queryForList(query,args.toArray());
        for (Map<String,Object> row:rows) {
            Object state=row.remove("headerState");
            OrderRules rules=OrderRules.of(state,row.get("fulfillmentMode"),row.get("paymentMode"),
                    row.get("paymentStatus"),"1".equals(String.valueOf(row.remove("hasAttempt"))));
            row.put("statusCode",rules.phase().name());
            row.put("canCancel",state!=null && state.equals(row.get("status")) && rules.canCancel(false)?1:0);
        }
        data.put("list",rows);
        data.put("total",count);
        return data;
    }

    public Map<String,Object> transition(String orderId, String action, Long actor, boolean staff) {
        if (actor==null || orderId==null || !orderId.matches("(?i)XH[0-9a-f]{32}[0-9]{2}"))
            throw new IllegalArgumentException("订单编号无效 / Неверный номер заказа");
        String prefix=orderId.substring(0,34).toUpperCase(Locale.ROOT);
        List<Map<String,Object>> rows=db.queryForList(
            "SELECT * FROM xiuhua_orders WHERE order_prefix=? FOR UPDATE",prefix);
        if (rows.isEmpty() || (!staff && !actor.equals(rows.get(0).get("user_id"))))
            throw new OrderConflict("订单不可用 / Заказ недоступен");
        Map<String,Object> order=rows.get(0);
        if ("legacy".equals(order.get("payment_mode")))
            throw new OrderConflict("历史订单需人工核对 / Проверьте прежний заказ вручную");
        String current=(String)order.get("status");
        boolean pickup="pickup".equals(order.get("mode"));
        boolean cancel="cancel".equals(action);
        String paid=(String)order.get("payment_status");
        boolean attempt=cancel && "unpaid".equals(paid) && !db.queryForList(
                "SELECT status FROM xiuhua_payment_attempts WHERE order_prefix=? "+
                "AND status<>'canceled' FOR UPDATE",prefix).isEmpty();
        OrderRules rules=OrderRules.of(current,order.get("mode"),order.get("payment_mode"),paid,attempt);
        OrderRules.Phase next=rules.next(action,staff);
        if (next==null) throw new OrderConflict("当前状态或付款条件不允许该操作 / Действие недоступно");
        String target=next.stored;

        List<Map<String,Object>> lines=db.queryForList(
            "SELECT orderid,userid,status,total,goodid,buynumber,stock_reserved FROM orders "+
            "WHERE order_prefix=? ORDER BY goodid FOR UPDATE",prefix);
        BigDecimal subtotal=BigDecimal.ZERO;
        boolean found=false;
        for (Map<String,Object> line:lines) {
            if (!order.get("user_id").equals(line.get("userid")) || !current.equals(line.get("status")))
                throw new OrderConflict("明细状态不一致 / Проверьте состав заказа");
            found |= orderId.equalsIgnoreCase((String)line.get("orderid"));
            subtotal=subtotal.add((BigDecimal)line.get("total"));
        }
        if (!found || lines.size()!=(int)order.get("line_count") || subtotal.compareTo((BigDecimal)order.get("subtotal"))!=0)
            throw new OrderConflict("订单金额或明细异常 / Проверьте заказ");
        if (cancel) {
            for (Map<String,Object> line:lines) {
                Object reserved=line.get("stock_reserved");
                if ((Boolean.TRUE.equals(reserved) || "1".equals(reserved.toString())) &&
                    db.update("UPDATE xiuhua_stock SET available=available+? WHERE dish_id=?",
                              line.get("buynumber"),line.get("goodid"))!=1)
                    throw new OrderConflict("库存记录缺失 / Не удалось вернуть остаток");
            }
        }
        String delivery=pickup?"none":cancel?"cancelled":"配送中".equals(target)?"in_transit":
                        "已完成".equals(target)?"delivered":"waiting";
        int updated=db.update("UPDATE orders SET status=? WHERE order_prefix=? AND userid=? AND status=?",
                              target,prefix,order.get("user_id"),current);
        if (updated!=lines.size()) throw new OrderConflict("状态变更冲突 / Обновите заказ");
        db.update("UPDATE xiuhua_orders SET status=?,delivery_status=? WHERE order_prefix=?",target,delivery,prefix);
        db.update("INSERT INTO xiuhua_order_history(order_prefix,actor_type,actor_id,event_type,previous_status,new_status) "+
                  "VALUES(?,?,?,?,?,?)",prefix,staff?"admin":"customer",actor,action,current,target);
        if ("complete".equals(action)) commerce.completed(prefix);
        Map<String,Object> result=new HashMap<>();
        result.put("orderId",prefix);
        result.put("status",target);
        result.put("items",updated);
        return result;
    }
}
