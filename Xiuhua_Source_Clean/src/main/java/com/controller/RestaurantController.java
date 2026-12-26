package com.controller;

import java.util.Arrays;
import java.util.Map;
import javax.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import com.baomidou.mybatisplus.mapper.EntityWrapper;
import com.annotation.IgnoreAuth;
import com.entity.RestaurantEntity;
import com.service.RestaurantService;
import com.utils.PageUtils;
import com.utils.R;
import com.utils.MPUtil;

/**
 * 门店信息
 * 后端接口
 */
@RestController
@RequestMapping("/mendianxinxi")
public class RestaurantController {
    @Autowired
    private RestaurantService restaurantService;

    /**
     * 后端列表
     */
    @RequestMapping("/page")
    public R page(@RequestParam Map<String, Object> params,RestaurantEntity mendianxinxi,
        HttpServletRequest request){

        return list(params, mendianxinxi, request);
    }

    /**
     * 前端列表
     */
    @IgnoreAuth
    @RequestMapping("/list")
    public R list(@RequestParam Map<String, Object> params,RestaurantEntity mendianxinxi, HttpServletRequest request){
        EntityWrapper<RestaurantEntity> ew = new EntityWrapper<RestaurantEntity>();
        PageUtils page = restaurantService.queryPage(params, MPUtil.sort(MPUtil.between(MPUtil.likeOrEq(ew, mendianxinxi), params), params));

        return R.ok().put("data", page);
    }

    /**
     * 后端详情
     */
    @RequestMapping({"/info/{id}", "/detail/{id}"})
    public R info(@PathVariable("id") Long id){
        RestaurantEntity mendianxinxi = restaurantService.selectById(id);
        return R.ok().put("data", mendianxinxi);
    }

    /**
     * 后端保存
     */
    @org.springframework.web.bind.annotation.PostMapping({"/save", "/add"})
    public R save(@RequestBody RestaurantEntity mendianxinxi, HttpServletRequest request){
        mendianxinxi.setId(null);

        restaurantService.insert(mendianxinxi);
        return R.ok();
    }

    /**
     * 修改
     */
    @org.springframework.web.bind.annotation.PostMapping("/update")
    public R update(@RequestBody RestaurantEntity mendianxinxi, HttpServletRequest request){

        restaurantService.updateById(mendianxinxi);
        return R.ok();
    }

    /**
     * 删除
     */
    @org.springframework.web.bind.annotation.PostMapping("/delete")
    public R delete(@RequestBody Long[] ids){
        restaurantService.deleteBatchIds(Arrays.asList(ids));
        return R.ok();
    }

}
