package com.controller;

import javax.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import com.baomidou.mybatisplus.mapper.EntityWrapper;
import com.entity.FavoriteEntity;
import com.service.FavoriteService;
import com.utils.PageUtils;
import com.utils.R;

/**
 * 收藏表
 * 后端接口
 */
@RestController
@RequestMapping("/storeup")
public class FavoriteController {
    @Autowired
    private FavoriteService favoriteService;
    @Autowired private com.service.DishFavoritesService dishes;

    private long customer(HttpServletRequest request) {
        if (!"yonghu".equals(request.getAttribute("tableName"))) throw new IllegalStateException("Customer required");
        return (Long) request.getAttribute("userId");
    }

    @org.springframework.web.bind.annotation.GetMapping("/dishes")
    public R dishes(HttpServletRequest request) {
        return R.ok().put("data", dishes.findDishes(customer(request)));
    }

    @org.springframework.web.bind.annotation.PostMapping("/dishes")
    public R saveDishes(@RequestBody com.fasterxml.jackson.databind.JsonNode body, HttpServletRequest request) {
        com.fasterxml.jackson.databind.JsonNode values = body.path("ids");
        if (!values.isArray() || values.size() == 0 || values.size() > 500 || !body.path("saved").isBoolean()) {
            return R.error(400, "收藏参数无效 / Проверьте избранное");
        }
        java.util.Set<Long> ids = new java.util.LinkedHashSet<>();
        for (com.fasterxml.jackson.databind.JsonNode value : values) {
            if (!value.isIntegralNumber() || !value.canConvertToLong() || value.asLong() < 1)
                return R.error(400, "无效的菜品编号 / Неверный номер блюда");
            ids.add(value.asLong());
        }
        return R.ok().put("data", dishes.updateDishes(customer(request), ids, body.get("saved").asBoolean()));
    }

    @org.springframework.web.bind.annotation.GetMapping("/list")
    public R list(@RequestParam(value="page", defaultValue="1") int page,
                  @RequestParam(value="limit", defaultValue="100") int limit,
                  HttpServletRequest request) {
        Object user = request.getAttribute("userId");
        if (!(user instanceof Long) || !"yonghu".equals(request.getAttribute("tableName"))) {
            return R.error(403, "无权查看收藏 / Нет доступа к избранному");
        }
        if (page < 1 || page > 10000 || limit < 1) return R.error(400, "分页无效 / Неверная страница");
        EntityWrapper<FavoriteEntity> own = new EntityWrapper<>();
        own.eq("userid", user).orderBy("id", false);
        com.baomidou.mybatisplus.plugins.Page<FavoriteEntity> result =
            new com.baomidou.mybatisplus.plugins.Page<>(page, Math.min(100, limit));
        return R.ok().put("data",new PageUtils(favoriteService.selectPage(result, own)));
    }
}
