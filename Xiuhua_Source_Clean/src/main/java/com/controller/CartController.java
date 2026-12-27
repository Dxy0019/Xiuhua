package com.controller;

import com.service.CartOperationsService;
import com.utils.R;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import javax.servlet.http.HttpServletRequest;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.HandlerMapping;
@RestController
@RequestMapping("/cart")
public class CartController {
    private final CartOperationsService cart;

    public CartController(CartOperationsService cart) { this.cart = cart; }

    private static long customer(HttpServletRequest request) {
        Object id = request.getAttribute("userId");
        if (!(id instanceof Long) || !"yonghu".equals(request.getAttribute("tableName"))) {
            throw new IllegalArgumentException("请先登录 / Войдите");
        }
        return (Long) id;
    }

    private static long positive(Object value) {
        String text = String.valueOf(value);
        if (!text.matches("[1-9][0-9]{0,18}")) throw new IllegalArgumentException();
        return Long.parseLong(text);
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public R invalid() { return R.error(400, "购物车参数无效 / Неверные параметры корзины"); }

    @GetMapping({"/list","/page","/lists","/query"})
    public R list(HttpServletRequest request,
                  @RequestParam(value="id", required=false) Long id,
                  @RequestParam(value="goodid", required=false) Long dish,
                  @RequestParam(value="page", defaultValue="1") int page,
                  @RequestParam(value="limit", defaultValue="100") int limit) {
        if (page < 1 || page > 10000 || limit < 1) return invalid();
        String path = String.valueOf(request.getAttribute(HandlerMapping.BEST_MATCHING_PATTERN_ATTRIBUTE));
        com.utils.PageUtils result = cart.findPage(customer(request), id, dish, page,
                path.endsWith("/lists") ? 500 : Math.min(500,limit));
        if (path.endsWith("/lists")) return R.ok().put("data", result.list());
        if (path.endsWith("/query")) return R.ok().put("data", result.list().isEmpty() ? null : result.list().get(0));
        return R.ok().put("data", result);
    }

    @GetMapping({"/info/{id}","/detail/{id}"})
    public R detail(@PathVariable("id") Long id, HttpServletRequest request) {
        List<?> found = cart.findPage(customer(request), id, null, 1, 1).list();
        return found.isEmpty() ? R.error(404, "购物车记录不存在 / Позиция не найдена") : R.ok().put("data", found.get(0));
    }

    @PostMapping({"/save","/add","/update"})
    public R save(@RequestBody Map<String,Object> input, HttpServletRequest request) {
        if (input.containsKey("tablename") && !"xiaochixinxi".equals(input.get("tablename"))) return invalid();
        long quantity = positive(input.get("buynumber"));
        if (quantity > 99) return invalid();
        boolean update = String.valueOf(request.getAttribute(HandlerMapping.BEST_MATCHING_PATTERN_ATTRIBUTE)).endsWith("/update");
        Long row = update ? positive(input.get("id")) : null;
        Long dish = update && !input.containsKey("goodid") ? null : positive(input.get("goodid"));
        // New clients send zero on creation. A retried first tap must not increment
        // a row that was created while the first response was in flight.
        Long expected = null;
        if (input.containsKey("expectedQuantity")) {
            if (update) expected = positive(input.get("expectedQuantity"));
            else if ("0".equals(String.valueOf(input.get("expectedQuantity")))) expected = 0L;
            else return invalid();
        }
        return cart.updateItem(customer(request), row, dish, (int) quantity, expected);
    }

    @PostMapping("/delete")
    public R delete(@RequestBody List<Object> values, HttpServletRequest request) {
        if (values.isEmpty() || values.size() > 500) return invalid();
        // Legacy clients send an array of IDs. The live UI supplies the displayed
        // quantity for every row, including a decrement from one to zero.
        boolean checked = values.get(0) instanceof Map;
        Map<Long,Long> expected = new LinkedHashMap<>();
        for (Object value : values) {
            if (checked != (value instanceof Map)) return invalid();
            Map<?,?> row = checked ? (Map<?,?>) value : null;
            long id = positive(checked ? row.get("id") : value);
            if (expected.containsKey(id)) return invalid();
            expected.put(id, checked ? positive(row.get("expectedQuantity")) : null);
        }
        return cart.deleteItems(customer(request), expected);
    }
}
