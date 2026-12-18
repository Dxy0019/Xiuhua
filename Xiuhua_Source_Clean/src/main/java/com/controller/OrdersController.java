package com.controller;

import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Calendar;
import java.util.Map;
import java.util.HashMap;
import java.util.Iterator;
import java.util.Date;
import java.util.List;
import javax.servlet.http.HttpServletRequest;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.bind.annotation.RequestMethod;

import com.utils.ValidatorUtils;
import org.apache.commons.lang3.StringUtils;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import com.baomidou.mybatisplus.mapper.EntityWrapper;
import com.baomidou.mybatisplus.mapper.Wrapper;
import com.annotation.IgnoreAuth;

import com.entity.OrdersEntity;
import com.entity.view.OrdersView;

import com.service.OrdersService;
import com.service.TokenService;
import com.utils.PageUtils;
import com.utils.R;
import com.utils.MD5Util;
import com.utils.MPUtil;
import com.utils.CommonUtil;


/**
 * 订单
 * 后端接口
 * @author 
 * @email 
 * @date 2021-03-16 10:41:17
 */
@RestController
@RequestMapping("/orders")
public class OrdersController {
    @Autowired
    private OrdersService ordersService;

    @Autowired
    private PlatformTransactionManager transactionManager;

    private boolean isAdmin(HttpServletRequest request) {
        return "users".equals(request.getSession().getAttribute("tableName"));
    }

    private Long currentUserId(HttpServletRequest request) {
        Object id = request.getSession().getAttribute("userId");
        return id instanceof Long ? (Long) id : null;
    }

    private boolean canAccess(OrdersEntity order, HttpServletRequest request) {
        return order != null && (isAdmin(request) ||
                (currentUserId(request) != null && currentUserId(request).equals(order.getUserid())));
    }
    



    /**
     * V11: restaurant staff can advance an entire checkout, not a single dish.
     * V8 stored one orderid per line: XH + 32 hex chars + 2-digit line suffix.
     * No monetary fields or payment flags are ever changed here.
     * This is staff acknowledgement, NOT a payment confirmation.
     */
    @RequestMapping(value = "/admin/transition", method = RequestMethod.POST)
    public R adminTransition(@RequestBody Map<String, String> body, HttpServletRequest request) {
        if (!isAdmin(request)) return R.error(403, "仅管理员可以处理订单 / Только администратор");
        if (body == null) return R.error(400, "缺少订单参数 / Нет данных заказа");
        final String orderId = body.get("orderid");
        final String action = body.get("action");
        // TransactionTemplate is explicit because the legacy XML transaction AOP
        // advises com.service..* only; controller @Transactional would be ignored.
        return new TransactionTemplate(transactionManager).execute(tx -> transitionOrderGroup(orderId, action));
    }

    private R transitionOrderGroup(String orderId, String action) {
        if (orderId == null || !orderId.matches("(?i)XH[0-9a-f]{32}[0-9]{2}"))
            return R.error(400, "当前只支持 V8 新订单的接单流程 / Только новые заказы V8");
        String prefix = orderId.substring(0, orderId.length() - 2).toUpperCase(java.util.Locale.ROOT);
        String target;
        String source;
        if ("accept".equals(action)) {source = "未支付"; target = "已接单";}
        else if ("prepare".equals(action)) {source = "已接单"; target = "制作中";}
        else if ("dispatch".equals(action)) {source = "制作中"; target = "配送中";}
        else if ("complete".equals(action)) {source = "配送中"; target = "已完成";}
        else if ("cancel".equals(action)) {source = null; target = "已取消";}
        else return R.error(400, "未知操作 / Неизвестное действие");

        List<OrdersEntity> lines = ordersService.selectList(
            new EntityWrapper<OrdersEntity>().like("orderid", prefix));
        if (lines == null || lines.isEmpty()) return R.error(404, "订单不存在 / Заказ не найден");
        Long owner = lines.get(0).getUserid();
        String current = lines.get(0).getStatus();
        if (owner == null || current == null) return R.error(409, "订单资料不完整 / Некорректный заказ");
        for (OrdersEntity line : lines) {
            // Prevent an order split across two people or inconsistent line states.
            if (!owner.equals(line.getUserid()) || !current.equals(line.getStatus())
                    || !line.getOrderid().toUpperCase(java.util.Locale.ROOT).matches("XH[0-9A-F]{32}[0-9]{2}")
                    || !line.getOrderid().toUpperCase(java.util.Locale.ROOT).startsWith(prefix))
                return R.error(409, "订单明细状态不一致，请人工检查 / Проверьте позиции заказа");
        }
        if ("cancel".equals(action)) {
            if (!("未支付".equals(current) || "已接单".equals(current) || "制作中".equals(current)))
                return R.error(409, "订单当前不能取消 / Отмена недоступна");
        } else if (!source.equals(current)) {
            return R.error(409, "订单状态已改变，请刷新 / Состояние заказа изменилось");
        }
        OrdersEntity update = new OrdersEntity();
        update.setStatus(target);
        boolean changed = ordersService.update(update,
            new EntityWrapper<OrdersEntity>().like("orderid", prefix)
                .eq("userid", owner).eq("status", current));
        if (!changed) return R.error(409, "状态更新失败，请刷新 / Обновление не выполнено");
        return R.ok("订单状态已更新（不代表已付款） / Статус обновлён, оплата не подтверждена")
            .put("orderId", prefix).put("status", target).put("items", lines.size());
    }

    /**
     * 后端列表
     */
    @RequestMapping("/page")
    public R page(@RequestParam Map<String, Object> params,OrdersEntity orders, 
		HttpServletRequest request){
    	if(!isAdmin(request)) {
    		orders.setUserid((Long)request.getSession().getAttribute("userId"));
    	}

        EntityWrapper<OrdersEntity> ew = new EntityWrapper<OrdersEntity>();
    	PageUtils page = ordersService.queryPage(params, MPUtil.sort(MPUtil.between(MPUtil.likeOrEq(ew, orders), params), params));
		request.setAttribute("data", page);
        return R.ok().put("data", page);
    }
    
    /**
     * 前端列表
     */
    @RequestMapping("/list")
    public R list(@RequestParam Map<String, Object> params,OrdersEntity orders, HttpServletRequest request){
        if (!isAdmin(request)) orders.setUserid(currentUserId(request));
        EntityWrapper<OrdersEntity> ew = new EntityWrapper<OrdersEntity>();
    	PageUtils page = ordersService.queryPage(params, MPUtil.sort(MPUtil.between(MPUtil.likeOrEq(ew, orders), params), params));
		request.setAttribute("data", page);
        return R.ok().put("data", page);
    }

	/**
     * 列表
     */
    @RequestMapping("/lists")
    public R list( OrdersEntity orders, HttpServletRequest request){
        if (!isAdmin(request)) return R.error(403, "无权限 / Доступ запрещён");
       	EntityWrapper<OrdersEntity> ew = new EntityWrapper<OrdersEntity>();
      	ew.allEq(MPUtil.allEQMapPre( orders, "orders")); 
        return R.ok().put("data", ordersService.selectListView(ew));
    }

	 /**
     * 查询
     */
    @RequestMapping("/query")
    public R query(OrdersEntity orders, HttpServletRequest request){
        if (!isAdmin(request)) return R.error(403, "无权限 / Доступ запрещён");
        EntityWrapper< OrdersEntity> ew = new EntityWrapper< OrdersEntity>();
 		ew.allEq(MPUtil.allEQMapPre( orders, "orders")); 
		OrdersView ordersView =  ordersService.selectView(ew);
		return R.ok("查询订单成功").put("data", ordersView);
    }
	
    /**
     * 后端详情
     */
    @RequestMapping("/info/{id}")
    public R info(@PathVariable("id") Long id, HttpServletRequest request){
        OrdersEntity orders = ordersService.selectById(id);
        if (!canAccess(orders, request)) return R.error(403, "无权限查看此订单 / Нет доступа к заказу");
        return R.ok().put("data", orders);
    }

    /**
     * 前端详情
     */
    @RequestMapping("/detail/{id}")
    public R detail(@PathVariable("id") Long id, HttpServletRequest request){
        OrdersEntity orders = ordersService.selectById(id);
        if (!canAccess(orders, request)) return R.error(403, "无权限查看此订单 / Нет доступа к заказу");
        return R.ok().put("data", orders);
    }
    



    /**
     * 后端保存
     */
    @RequestMapping("/save")
    public R save(@RequestBody OrdersEntity orders, HttpServletRequest request){
    	orders.setId(new Date().getTime()+new Double(Math.floor(Math.random()*1000)).longValue());
    	//ValidatorUtils.validateEntity(orders);
    	orders.setUserid((Long)request.getSession().getAttribute("userId"));

        ordersService.insert(orders);
        return R.ok();
    }
    
    /**
     * 前端保存
     */
    @RequestMapping("/add")
    public R add(@RequestBody OrdersEntity orders, HttpServletRequest request){
        // Customer ownership comes from the verified token, not the JSON payload.
        if (!isAdmin(request)) orders.setUserid(currentUserId(request));
    	orders.setId(new Date().getTime()+new Double(Math.floor(Math.random()*1000)).longValue());
    	//ValidatorUtils.validateEntity(orders);

        ordersService.insert(orders);
        return R.ok();
    }

    /**
     * 修改
     */
    @RequestMapping("/update")
    public R update(@RequestBody OrdersEntity orders, HttpServletRequest request){
        OrdersEntity current = orders.getId() == null ? null : ordersService.selectById(orders.getId());
        if (!canAccess(current, request))
            return R.error(403, "无权限修改此订单 / Нет доступа к заказу");
        if (!isAdmin(request)) {
            // V8 orders are submitted as unpaid. Only staff may confirm payment.
            if (current.getOrderid() != null && current.getOrderid().startsWith("XH")) {
                if ("已发货".equals(current.getStatus()) && "已完成".equals(orders.getStatus())) {
                    current.setStatus("已完成");
                    ordersService.updateById(current);
                    return R.ok();
                }
                return R.error(403, "请联系餐厅确认付款 / Оплату подтверждает ресторан");
            }
            orders.setUserid(current.getUserid());
        }
        // WARNING: older, non-V8 order flows still need separate payment hardening.
        ordersService.updateById(orders);//全部更新
        return R.ok();
    }
    

    /**
     * 删除
     */
    @RequestMapping("/delete")
    public R delete(@RequestBody Long[] ids, HttpServletRequest request){
        if (!isAdmin(request)) return R.error(403, "无权限删除订单 / Нет доступа");
        ordersService.deleteBatchIds(Arrays.asList(ids));
        return R.ok();
    }
    
    /**
     * 提醒接口
     */
	@RequestMapping("/remind/{columnName}/{type}")
	public R remindCount(@PathVariable("columnName") String columnName, HttpServletRequest request, 
						 @PathVariable("type") String type,@RequestParam Map<String, Object> map) {
		map.put("column", columnName);
		map.put("type", type);
		
		if(type.equals("2")) {
			SimpleDateFormat sdf = new SimpleDateFormat("yyyy-MM-dd");
			Calendar c = Calendar.getInstance();
			Date remindStartDate = null;
			Date remindEndDate = null;
			if(map.get("remindstart")!=null) {
				Integer remindStart = Integer.parseInt(map.get("remindstart").toString());
				c.setTime(new Date()); 
				c.add(Calendar.DAY_OF_MONTH,remindStart);
				remindStartDate = c.getTime();
				map.put("remindstart", sdf.format(remindStartDate));
			}
			if(map.get("remindend")!=null) {
				Integer remindEnd = Integer.parseInt(map.get("remindend").toString());
				c.setTime(new Date());
				c.add(Calendar.DAY_OF_MONTH,remindEnd);
				remindEndDate = c.getTime();
				map.put("remindend", sdf.format(remindEndDate));
			}
		}
		
		Wrapper<OrdersEntity> wrapper = new EntityWrapper<OrdersEntity>();
		if(map.get("remindstart")!=null) {
			wrapper.ge(columnName, map.get("remindstart"));
		}
		if(map.get("remindend")!=null) {
			wrapper.le(columnName, map.get("remindend"));
		}
		if(!isAdmin(request)) {
    		wrapper.eq("userid", (Long)request.getSession().getAttribute("userId"));
    	}


		int count = ordersService.selectCount(wrapper);
		return R.ok().put("count", count);
	}
	
	


}
