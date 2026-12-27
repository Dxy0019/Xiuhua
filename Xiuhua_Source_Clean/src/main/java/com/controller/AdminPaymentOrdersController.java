package com.controller;

import com.service.order.OrderRules;
import com.utils.R;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestMethod;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import javax.annotation.PostConstruct;
import javax.servlet.http.HttpServletRequest;
import javax.sql.DataSource;
import java.util.*;

/** V13.2: staff queue reads verified TEST payments separately from fulfillment. */
@RestController
@RequestMapping("/orders/admin")
public class AdminPaymentOrdersController {
    @Autowired private DataSource dataSource;
    private JdbcTemplate db;
    @PostConstruct public void init() { db = new JdbcTemplate(dataSource); }
    private static final String MODERN = "UPPER(o.orderid) REGEXP '^XH[0-9A-F]{32}[0-9]{2}$'";
    private static final String GROUP_KEY = "CASE WHEN " + MODERN + " THEN UPPER(LEFT(o.orderid,34)) ELSE CONCAT('legacy:',o.id) END";
    private static final String FROM = " FROM orders o LEFT JOIN xiuhua_orders h ON h.order_prefix=o.order_prefix LEFT JOIN xiuhua_payment_attempts p ON (" + MODERN + ") AND BINARY p.order_prefix=BINARY UPPER(LEFT(o.orderid,34)) AND p.user_id=o.userid ";
    private static final String PAY = "CASE "+
        "WHEN h.payment_status IN ('refunded','partially_refunded') THEN h.payment_status "+
        "WHEN h.payment_status='paid' AND p.status='succeeded' THEN 'succeeded' "+
        "WHEN h.payment_status='paid' OR p.status='succeeded' THEN 'review' "+
        "WHEN p.id IS NOT NULL THEN p.status WHEN o.status='已支付' THEN 'legacy_paid' ELSE 'not_started' END";

    @RequestMapping(value="/payment-page",method=RequestMethod.GET,produces="application/json;charset=UTF-8")
    public R page(@RequestParam(value="page",defaultValue="1") int page,
                  @RequestParam(value="limit",defaultValue="20") int limit,
                  @RequestParam(value="filter",defaultValue="all") String filter,
                  @RequestParam(value="search",defaultValue="") String search,
                  HttpServletRequest request) {
        if (!"users".equals(request.getAttribute("tableName")))
            return R.error(403,"仅管理员可查看订单 / Только администратор");
        page=Math.max(1,Math.min(page,1000000)); limit=Math.max(1,Math.min(limit,100));
        if (search.length()>120) return R.error(400,"搜索文字过长");
        List<Object> args=new ArrayList<Object>();
        StringBuilder having=new StringBuilder(" HAVING 1=1");
        if ("已支付".equals(filter)) having.append(" AND MAX(CASE WHEN ("+PAY+")='succeeded' THEN 1 ELSE 0 END)=1");
        else if ("已退款".equals(filter)) having.append(" AND MAX(CASE WHEN ("+PAY+") IN ('refunded','partially_refunded') OR o.status='已退款' THEN 1 ELSE 0 END)=1");
        else if ("legacy_paid".equals(filter)) having.append(" AND MAX(CASE WHEN ("+PAY+")='legacy_paid' THEN 1 ELSE 0 END)=1");
        else if ("awaiting_payment".equals(filter)) having.append(" AND MAX(CASE WHEN ("+PAY+") IN ('not_started','creating','pending','canceled','waiting_for_capture') THEN 1 ELSE 0 END)=1");
        else if (!"all".equals(filter)) {
            if (!Arrays.asList("未支付","已接单","制作中","配送中","已完成","已取消","已发货","已退款").contains(filter)) return R.error(400,"未知筛选条件");
            having.append(" AND MAX(CASE WHEN o.status=? THEN 1 ELSE 0 END)=1"); args.add(filter);
        }
        if (!search.trim().isEmpty()) {
            having.append(" AND MAX(CASE WHEN LOCATE(LOWER(?),LOWER(CONCAT_WS(' ',o.orderid,o.goodname,o.address)))>0 THEN 1 ELSE 0 END)=1");
            args.add(search.trim());
        }
        String grouped="SELECT "+GROUP_KEY+" AS group_key,o.userid AS owner,MAX(o.addtime) AS newest"+FROM+" GROUP BY "+GROUP_KEY+",o.userid"+having;
        Long total=db.queryForObject("SELECT COUNT(*) FROM ("+grouped+") q",args.toArray(),Long.class);
        long count=total==null?0:total;
        long pages=Math.max(1,(count+limit-1)/limit);
        page=(int)Math.min(page,pages);
        List<Object> pageArgs=new ArrayList<Object>(args); pageArgs.add(limit);pageArgs.add((page-1)*limit);
        // Page whole order keys first, then fetch all their lines in a single query.
        String batch=grouped+" ORDER BY newest DESC,group_key DESC,owner DESC LIMIT ? OFFSET ?";
        List<Map<String,Object>> lines=db.queryForList(
            "SELECT o.id,o.orderid,o.goodid,h.delivery_fee AS deliveryFee,h.mode AS fulfillmentMode,"+
            "h.status AS headerState,p.status AS attemptState,h.user_id AS headerOwner,"+
            "h.payment_mode AS paymentMode,h.payment_status AS verifiedStatus,o.userid,o.goodname,"+
            "o.buynumber,o.price,o.total,o.address,o.status,DATE_FORMAT(o.addtime,'%Y-%m-%d %H:%i:%s') AS addtime, "+
            PAY+" AS paymentStatus,p.amount AS paymentAmount,CASE WHEN p.id IS NOT NULL THEN 1 ELSE 0 END AS paymentTracked"+
            FROM+" JOIN ("+batch+") batch ON BINARY ("+GROUP_KEY+")=BINARY batch.group_key AND o.userid=batch.owner "+
            "ORDER BY batch.newest DESC,batch.group_key DESC,batch.owner DESC,o.orderid,o.id",pageArgs.toArray());
        for (Map<String,Object> row:lines) {
            Object attempt=row.remove("attemptState");
            Object state=row.remove("headerState");
            Object owner=row.remove("headerOwner");
            boolean consistent=state!=null && state.equals(row.get("status")) && owner!=null && owner.equals(row.get("userid"));
            OrderRules rules=OrderRules.of(state,row.get("fulfillmentMode"),row.get("paymentMode"),
                    row.get("verifiedStatus"),attempt!=null && !"canceled".equals(attempt));
            row.put("statusCode",rules.phase().name());
            row.put("availableActions",consistent ? rules.actions(true) : List.of());
        }
        Map<String,Object> data=new HashMap<String,Object>();
        data.put("list",lines);data.put("total",count);data.put("totalPage",pages);data.put("currPage",page);
        return R.ok().put("data",data);
    }
}
