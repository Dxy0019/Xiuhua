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

import com.entity.XiaochileixingEntity;
import com.entity.view.XiaochileixingView;

import com.service.XiaochileixingService;
import com.service.TokenService;
import com.utils.PageUtils;
import com.utils.R;
import com.utils.MD5Util;
import com.utils.MPUtil;
import com.utils.CommonUtil;


/**
 * 菜品类型
 * 后端接口
 * @author 
 * @email 
 * @date 2021-03-16 10:41:17
 */
@RestController
@RequestMapping({"/xiaochileixing", "/menu-categories"})
public class XiaochileixingController {
    @com.annotation.IgnoreAuth
    @RequestMapping(value = "/labels", method = org.springframework.web.bind.annotation.RequestMethod.GET)
    public R labels() {
        Map<String, String> labels = new java.util.LinkedHashMap<>();
        for (XiaochileixingEntity row : xiaochileixingService.selectList(new EntityWrapper<XiaochileixingEntity>())) {
            if (StringUtils.isNotBlank(row.getRussianname())) {
                labels.put(row.getXiaochileixing(), row.getRussianname().trim());
            }
        }
        return R.ok().put("data", labels);
    }

    private boolean invalidRussianName(XiaochileixingEntity category) {
        return category.getRussianname() != null && category.getRussianname().trim().length() > 200;
    }
    @Autowired
    private XiaochileixingService xiaochileixingService;
    


    /**
     * 后端列表
     */
    @RequestMapping("/page")
    public R pageCategories(@RequestParam Map<String, Object> params, XiaochileixingEntity category, HttpServletRequest request) {
        return queryCategoriesPage(params, category, request);
    }
    
    /**
     * 前端列表
     */
    @RequestMapping("/list")
    public R listCategories(@RequestParam Map<String, Object> params, XiaochileixingEntity category, HttpServletRequest request) {
        return queryCategoriesPage(params, category, request);
    }

    private R queryCategoriesPage(Map<String, Object> params, XiaochileixingEntity category, HttpServletRequest request) {
        EntityWrapper<XiaochileixingEntity> ew = new EntityWrapper<XiaochileixingEntity>();
        PageUtils page = xiaochileixingService.queryPage(params, MPUtil.sort(MPUtil.between(MPUtil.likeOrEq(ew, category), params), params));
        request.setAttribute("data", page);
        return R.ok().put("data", page);
    }

	/**
     * 列表
     */
    @RequestMapping("/lists")
    public R findMatchingCategories( XiaochileixingEntity xiaochileixing){
       	EntityWrapper<XiaochileixingEntity> ew = new EntityWrapper<XiaochileixingEntity>();
      	ew.allEq(MPUtil.allEQMapPre( xiaochileixing, "xiaochileixing")); 
        return R.ok().put("data", xiaochileixingService.selectListView(ew));
    }

	 /**
     * 查询
     */
    @RequestMapping("/query")
    public R query(XiaochileixingEntity xiaochileixing){
        EntityWrapper< XiaochileixingEntity> ew = new EntityWrapper< XiaochileixingEntity>();
 		ew.allEq(MPUtil.allEQMapPre( xiaochileixing, "xiaochileixing")); 
		XiaochileixingView xiaochileixingView =  xiaochileixingService.selectView(ew);
		return R.ok("查询菜品类型成功").put("data", xiaochileixingView);
    }
	
    @RequestMapping({"/info/{id}", "/detail/{id}"})
    public R getCategoryDetails(@PathVariable("id") Long id) {
        XiaochileixingEntity category = xiaochileixingService.selectById(id);
        return R.ok().put("data", category);
    }
    



    /**
     * 后端保存
     */
    @RequestMapping({"/save", "/add"})
    public R createCategory(@RequestBody XiaochileixingEntity category) {
        if (category == null || StringUtils.isBlank(category.getXiaochileixing()) || category.getXiaochileixing().length() > 200) return R.error(400, "分类名称无效 / Укажите категорию");
        if (invalidRussianName(category)) return R.error(400, "俄文名称超过 200 字 / Название слишком длинное");
        if (category.getRussianname() != null) category.setRussianname(category.getRussianname().trim());
        category.setId(new Date().getTime()+new Double(Math.floor(Math.random()*1000)).longValue());


        xiaochileixingService.insert(category);
        return R.ok();
    }

    /**
     * 修改
     */
    @RequestMapping("/update")
    public R update(@RequestBody XiaochileixingEntity xiaochileixing, HttpServletRequest request){
        if (xiaochileixing == null || StringUtils.isBlank(xiaochileixing.getXiaochileixing()) || xiaochileixing.getXiaochileixing().length() > 200) return R.error(400, "分类名称无效 / Укажите категорию");
        if (invalidRussianName(xiaochileixing)) return R.error(400, "俄文名称超过 200 字 / Название слишком длинное");
        if (xiaochileixing.getRussianname() != null) xiaochileixing.setRussianname(xiaochileixing.getRussianname().trim());
        if (xiaochileixing.getId() == null || xiaochileixingService.selectById(xiaochileixing.getId()) == null) return R.error(404, "分类不存在 / Категория не найдена");
        //ValidatorUtils.validateEntity(xiaochileixing);
        xiaochileixingService.updateById(xiaochileixing);//全部更新
        return R.ok();
    }
    

    /**
     * 删除
     */
    @RequestMapping("/delete")
    public R delete(@RequestBody Long[] ids){
        if (ids == null || ids.length == 0 || ids.length > 200 || Arrays.asList(ids).contains(null)) return R.error(400, "无效的分类列表 / Некорректный список");
        xiaochileixingService.deleteBatchIds(Arrays.asList(ids));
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
		
		Wrapper<XiaochileixingEntity> wrapper = new EntityWrapper<XiaochileixingEntity>();
		if(map.get("remindstart")!=null) {
			wrapper.ge(columnName, map.get("remindstart"));
		}
		if(map.get("remindend")!=null) {
			wrapper.le(columnName, map.get("remindend"));
		}


		int count = xiaochileixingService.selectCount(wrapper);
		return R.ok().put("count", count);
	}
	
	


}
