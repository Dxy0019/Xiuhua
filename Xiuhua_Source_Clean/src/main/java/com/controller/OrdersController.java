package com.controller;

import java.text.SimpleDateFormat;
import java.util.Arrays;
import java.util.Calendar;
import java.util.Map;
import java.util.Date;
import javax.servlet.http.HttpServletRequest;
import com.service.OrderWorkflow;
import com.service.impl.OrderConflict;
import org.springframework.dao.ConcurrencyFailureException;
import org.springframework.web.bind.annotation.RequestMethod;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import com.baomidou.mybatisplus.mapper.EntityWrapper;
import com.baomidou.mybatisplus.mapper.Wrapper;

import com.entity.OrdersEntity;
import com.entity.view.OrdersView;

import com.service.OrdersService;
import com.utils.PageUtils;
import com.utils.R;
import com.utils.MPUtil;

/** 订单查询和履约状态变更。 */
@RestController
@RequestMapping("/orders")
public class OrdersController {
    @Autowired
    private OrdersService ordersService;

    @Autowired
    private OrderWorkflow workflow;

    private boolean isAdmin(HttpServletRequest request) {
        return "users".equals(request.getAttribute("tableName"));
    }

    private Long currentUserId(HttpServletRequest request) {
        Object id = request.getAttribute("userId");
        return id instanceof Long ? (Long) id : null;
    }

    private boolean canAccess(OrdersEntity order, HttpServletRequest request) {
        return order != null && (isAdmin(request) ||
                (currentUserId(request) != null && currentUserId(request).equals(order.getUserid())));
    }

    @RequestMapping(value="/admin/transition",method=RequestMethod.POST)
    public R adminTransition(@RequestBody Map<String,String> body,HttpServletRequest request) {
        if (!isAdmin(request)) return R.error(403,"仅管理员可以处理订单 / Только администратор");
        return transition(body,request,true);
    }

    @RequestMapping(value="/cancel",method=RequestMethod.POST)
    public R customerCancel(@RequestBody Map<String,String> body,HttpServletRequest request) {
        if (!"yonghu".equals(request.getAttribute("tableName"))) return R.error(403,"无权限 / Нет доступа");
        return transition(body,request,false);
    }

    private R transition(Map<String,String> body,HttpServletRequest request,boolean staff) {
        if (body==null) return R.error(400,"缺少订单参数 / Нет данных заказа");
        try {
            return R.ok(workflow.transition(body.get("orderid"),staff?body.get("action"):"cancel",currentUserId(request),staff));
        } catch (IllegalArgumentException ex) {
            return R.error(400,ex.getMessage());
        } catch (OrderConflict ex) {
            return R.error(409,ex.getMessage());
        } catch (ConcurrencyFailureException ex) {
            return R.error(409,"订单繁忙，请刷新 / Обновите заказ");
        }
    }

    @RequestMapping("/page")
    public R page(@RequestParam Map<String, Object> params,OrdersEntity orders,
            HttpServletRequest request){
        if(!isAdmin(request)) {
            orders.setUserid((Long)request.getAttribute("userId"));
        }

        EntityWrapper<OrdersEntity> ew = new EntityWrapper<OrdersEntity>();
        PageUtils page = ordersService.queryPage(params, MPUtil.sort(MPUtil.between(MPUtil.likeOrEq(ew, orders), params), params));
        request.setAttribute("data", page);
        return R.ok().put("data", page);
    }

    @RequestMapping("/list")
    public R list(@RequestParam Map<String, Object> params,OrdersEntity orders, HttpServletRequest request){
        if (!isAdmin(request)) {
            Long user=currentUserId(request);
            if (user==null) return R.error(403,"无权限 / Нет доступа");
            if ("1".equals(params.get("grouped"))) {
                try {
                    int page=Integer.parseInt(String.valueOf(params.getOrDefault("page",1)));
                    int limit=Integer.parseInt(String.valueOf(params.getOrDefault("limit",10)));
                    return R.ok().put("data",workflow.findCustomerOrders(user,orders.getStatus(),page,limit));
                } catch (IllegalArgumentException ex) {
                    return R.error(400,"页码无效 / Проверьте номер страницы");
                }
            }
            orders.setUserid(user);
        }
        EntityWrapper<OrdersEntity> ew = new EntityWrapper<OrdersEntity>();
        PageUtils page = ordersService.queryPage(params, MPUtil.sort(MPUtil.between(MPUtil.likeOrEq(ew, orders), params), params));
        request.setAttribute("data", page);
        return R.ok().put("data", page);
    }

    @RequestMapping("/lists")
    public R list( OrdersEntity orders, HttpServletRequest request){
        if (!isAdmin(request)) return R.error(403, "无权限 / Доступ запрещён");
        EntityWrapper<OrdersEntity> ew = new EntityWrapper<OrdersEntity>();
        ew.allEq(MPUtil.allEQMapPre( orders, "orders"));
        return R.ok().put("data", ordersService.selectListView(ew));
    }

    @RequestMapping("/query")
    public R query(OrdersEntity orders, HttpServletRequest request){
        if (!isAdmin(request)) return R.error(403, "无权限 / Доступ запрещён");
        EntityWrapper< OrdersEntity> ew = new EntityWrapper< OrdersEntity>();
        ew.allEq(MPUtil.allEQMapPre( orders, "orders"));
        OrdersView ordersView =  ordersService.selectView(ew);
        return R.ok("查询订单成功").put("data", ordersView);
    }

    @RequestMapping("/info/{id}")
    public R info(@PathVariable("id") Long id, HttpServletRequest request){
        OrdersEntity orders = ordersService.selectById(id);
        if (!canAccess(orders, request)) return R.error(403, "无权限查看此订单 / Нет доступа к заказу");
        return R.ok().put("data", orders);
    }

    @RequestMapping("/detail/{id}")
    public R detail(@PathVariable("id") Long id, HttpServletRequest request){
        OrdersEntity orders = ordersService.selectById(id);
        if (!canAccess(orders, request)) return R.error(403, "无权限查看此订单 / Нет доступа к заказу");
        return R.ok().put("data", orders);
    }

    /** All clients must use trusted checkout and state transitions. */
    @RequestMapping({"/add","/save","/update","/delete"})
    public R retiredWrite() {
        return R.error(410,"请使用新结算流程 / Используйте новую форму заказа");
    }

    @RequestMapping("/remind/{columnName}/{type}")
    public R remindCount(@PathVariable("columnName") String columnName, HttpServletRequest request,
            @PathVariable("type") String type,@RequestParam Map<String, Object> map) {
        if (!Arrays.asList("id","userid","addtime").contains(columnName)) return R.error(400,"字段不支持");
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
            wrapper.eq("userid", (Long)request.getAttribute("userId"));
        }

        int count = ordersService.selectCount(wrapper);
        return R.ok().put("count", count);
    }

}
