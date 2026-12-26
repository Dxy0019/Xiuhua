package com.controller;

import java.util.Map;
import javax.servlet.http.HttpServletRequest;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import com.baomidou.mybatisplus.mapper.EntityWrapper;
import com.annotation.IgnoreAuth;
import com.entity.DishEntity;
import com.service.DishService;
import com.utils.PageUtils;
import com.utils.R;
import com.utils.MPUtil;

/**
 * 菜品信息
 * 后端接口
 */
@RestController
@RequestMapping({"/xiaochixinxi", "/menu"})
public class DishController {
    private final DishService dishService;
    private final com.service.DishEditor editor;

    public DishController(DishService dishService, com.service.DishEditor editor) {
        this.dishService = dishService;
        this.editor = editor;
    }

    /**
     * 后端列表
     */
    @RequestMapping("/page")
    public R pageDishes(@RequestParam Map<String, Object> params, DishEntity dish, HttpServletRequest request) {
        return queryDishesPage(params, dish, request);
    }

    /**
     * 前端列表
     */
	@IgnoreAuth
    @RequestMapping("/list")
    public R listDishes(@RequestParam Map<String, Object> params, DishEntity dish, HttpServletRequest request) {
        return queryDishesPage(params, dish, request);
    }

    private R queryDishesPage(Map<String, Object> params, DishEntity dish, HttpServletRequest request) {
        EntityWrapper<DishEntity> ew = new EntityWrapper<DishEntity>();
        PageUtils page = dishService.queryPage(params, MPUtil.sort(MPUtil.between(MPUtil.likeOrEq(ew, dish), params), params));
        request.setAttribute("data", page);
        return R.ok().put("data", page);
    }

    @RequestMapping({"/info/{id}", "/detail/{id}"})
    public R getDishDetails(@PathVariable("id") Long id) {
        DishEntity dish = dishService.selectById(id);
        if (dish == null) return R.error(404, "菜品不存在 / Блюдо не найдено");
        return R.ok().put("data", dish);
    }

    @org.springframework.web.bind.annotation.PostMapping({"/save", "/add"})
    public R createDish(@RequestBody DishEntity dish) {
        return editor.create(dish);
    }

    @org.springframework.web.bind.annotation.PostMapping("/update")
    public R update(@RequestBody DishEntity dish) {
        return editor.update(dish);
    }

    @org.springframework.web.bind.annotation.PostMapping("/delete")
    public R delete(@RequestBody Long[] ids) {
        return editor.remove(ids);
    }
}
