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

import com.entity.XiaochixinxiEntity;
import com.entity.view.XiaochixinxiView;

import com.service.XiaochixinxiService;
import com.service.TokenService;
import com.utils.PageUtils;
import com.utils.R;
import com.utils.MD5Util;
import com.utils.MPUtil;
import com.utils.CommonUtil;


/**
 * 菜品信息
 * 后端接口
 * @author 
 * @email 
 * @date 2021-03-16 10:41:17
 */
@RestController
@RequestMapping({"/xiaochixinxi", "/menu"})
public class XiaochixinxiController {
    @Autowired
    private XiaochixinxiService xiaochixinxiService;

    private String validateDish(XiaochixinxiEntity dish, boolean create) {
        if (dish == null) return "缺少菜品信息 / Укажите блюдо";
        if (create && (StringUtils.isBlank(dish.getXinxibianhao()) || StringUtils.isBlank(dish.getXiaochimingcheng()) || dish.getPrice() == null))
            return "请填写编号、名称和价格 / Укажите код, название и цену";
        if ((dish.getXinxibianhao() != null && (StringUtils.isBlank(dish.getXinxibianhao()) || dish.getXinxibianhao().length() > 200))
                || (dish.getXiaochimingcheng() != null && (StringUtils.isBlank(dish.getXiaochimingcheng()) || dish.getXiaochimingcheng().length() > 200))
                || (dish.getXiaochileixing() != null && dish.getXiaochileixing().length() > 200)
                || (dish.getRussianname() != null && dish.getRussianname().length() > 250)
                || (dish.getRussiancategory() != null && dish.getRussiancategory().length() > 200)
                || (dish.getPortiontext() != null && dish.getPortiontext().length() > 120))
            return "菜品信息无效或过长 / Проверьте данные блюда";
        Float price = dish.getPrice();
        if (price != null && (!Float.isFinite(price) || price < 0 || price > 10000000))
            return "价格无效 / Некорректная цена";
        return null;
    }

    


    /**
     * 后端列表
     */
    @RequestMapping("/page")
    public R page(@RequestParam Map<String, Object> params,XiaochixinxiEntity xiaochixinxi, 
		HttpServletRequest request){

        EntityWrapper<XiaochixinxiEntity> ew = new EntityWrapper<XiaochixinxiEntity>();
    	PageUtils page = xiaochixinxiService.queryPage(params, MPUtil.sort(MPUtil.between(MPUtil.likeOrEq(ew, xiaochixinxi), params), params));
		request.setAttribute("data", page);
        return R.ok().put("data", page);
    }
    
    /**
     * 前端列表
     */
	@IgnoreAuth
    @RequestMapping("/list")
    public R list(@RequestParam Map<String, Object> params,XiaochixinxiEntity xiaochixinxi, HttpServletRequest request){
        EntityWrapper<XiaochixinxiEntity> ew = new EntityWrapper<XiaochixinxiEntity>();
    	PageUtils page = xiaochixinxiService.queryPage(params, MPUtil.sort(MPUtil.between(MPUtil.likeOrEq(ew, xiaochixinxi), params), params));
		request.setAttribute("data", page);
        return R.ok().put("data", page);
    }

	/**
     * 列表
     */
    @RequestMapping("/lists")
    public R list( XiaochixinxiEntity xiaochixinxi){
       	EntityWrapper<XiaochixinxiEntity> ew = new EntityWrapper<XiaochixinxiEntity>();
      	ew.allEq(MPUtil.allEQMapPre( xiaochixinxi, "xiaochixinxi")); 
        return R.ok().put("data", xiaochixinxiService.selectListView(ew));
    }

	 /**
     * 查询
     */
    @RequestMapping("/query")
    public R query(XiaochixinxiEntity xiaochixinxi){
        EntityWrapper< XiaochixinxiEntity> ew = new EntityWrapper< XiaochixinxiEntity>();
 		ew.allEq(MPUtil.allEQMapPre( xiaochixinxi, "xiaochixinxi")); 
		XiaochixinxiView xiaochixinxiView =  xiaochixinxiService.selectView(ew);
		return R.ok("查询菜品信息成功").put("data", xiaochixinxiView);
    }
	
    /**
     * 后端详情
     */
    @RequestMapping("/info/{id}")
    public R info(@PathVariable("id") Long id){
        XiaochixinxiEntity xiaochixinxi = xiaochixinxiService.selectById(id);
		if (xiaochixinxi == null) return R.error(404, "菜品不存在 / Блюдо не найдено");
		xiaochixinxi.setClicknum((xiaochixinxi.getClicknum() == null ? 0 : xiaochixinxi.getClicknum()) + 1);
		xiaochixinxi.setClicktime(new Date());
		xiaochixinxiService.updateById(xiaochixinxi);
        return R.ok().put("data", xiaochixinxi);
    }

    /**
     * 前端详情
     */
    @RequestMapping("/detail/{id}")
    public R detail(@PathVariable("id") Long id){
        XiaochixinxiEntity xiaochixinxi = xiaochixinxiService.selectById(id);
		if (xiaochixinxi == null) return R.error(404, "菜品不存在 / Блюдо не найдено");
		xiaochixinxi.setClicknum((xiaochixinxi.getClicknum() == null ? 0 : xiaochixinxi.getClicknum()) + 1);
		xiaochixinxi.setClicktime(new Date());
		xiaochixinxiService.updateById(xiaochixinxi);
        return R.ok().put("data", xiaochixinxi);
    }
    


    /**
     * 赞或踩
     */
    @RequestMapping("/thumbsup/{id}")
    public R vote(@PathVariable("id") String id,String type){
        XiaochixinxiEntity xiaochixinxi = xiaochixinxiService.selectById(id);
        if (xiaochixinxi == null) return R.error(404, "菜品不存在 / Блюдо не найдено");
        if (!"1".equals(type) && !"2".equals(type)) return R.error(400, "无效操作 / Некорректный запрос");
        if(type.equals("1")) {
            xiaochixinxi.setThumbsupnum((xiaochixinxi.getThumbsupnum() == null ? 0 : xiaochixinxi.getThumbsupnum())+1);
        } else {
            xiaochixinxi.setCrazilynum((xiaochixinxi.getCrazilynum() == null ? 0 : xiaochixinxi.getCrazilynum())+1);
        }
        xiaochixinxiService.updateById(xiaochixinxi);
        return R.ok("投票成功");
    }

    /**
     * 后端保存
     */
    @RequestMapping("/save")
    public R save(@RequestBody XiaochixinxiEntity xiaochixinxi, HttpServletRequest request){
        String error = validateDish(xiaochixinxi, true);
        if (error != null) return R.error(400, error);
    	xiaochixinxi.setId(new Date().getTime()+new Double(Math.floor(Math.random()*1000)).longValue());
    	//ValidatorUtils.validateEntity(xiaochixinxi);

        xiaochixinxiService.insert(xiaochixinxi);
        return R.ok();
    }
    
    /**
     * 前端保存
     */
	@RequestMapping("/add")
    public R add(@RequestBody XiaochixinxiEntity xiaochixinxi, HttpServletRequest request){
        String error = validateDish(xiaochixinxi, true);
        if (error != null) return R.error(400, error);
    	xiaochixinxi.setId(new Date().getTime()+new Double(Math.floor(Math.random()*1000)).longValue());
    	//ValidatorUtils.validateEntity(xiaochixinxi);

        xiaochixinxiService.insert(xiaochixinxi);
        return R.ok();
    }

    /**
     * 修改
     */
    @RequestMapping("/update")
    public R update(@RequestBody XiaochixinxiEntity xiaochixinxi, HttpServletRequest request){
        String error = validateDish(xiaochixinxi, false);
        if (error != null) return R.error(400, error);
        if (xiaochixinxi.getId() == null) return R.error(400, "缺少菜品编号 / Укажите идентификатор");
        if (xiaochixinxiService.selectById(xiaochixinxi.getId()) == null) return R.error(404, "菜品不存在 / Блюдо не найдено");

        //ValidatorUtils.validateEntity(xiaochixinxi);
        xiaochixinxiService.updateById(xiaochixinxi);//全部更新
        return R.ok();
    }
    

    /**
     * 删除
     */
    @RequestMapping("/delete")
    public R delete(@RequestBody Long[] ids){
        if (ids == null || ids.length == 0 || ids.length > 200 || Arrays.asList(ids).contains(null)) return R.error(400, "无效的菜品列表 / Некорректный список");
        xiaochixinxiService.deleteBatchIds(Arrays.asList(ids));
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
		
		Wrapper<XiaochixinxiEntity> wrapper = new EntityWrapper<XiaochixinxiEntity>();
		if(map.get("remindstart")!=null) {
			wrapper.ge(columnName, map.get("remindstart"));
		}
		if(map.get("remindend")!=null) {
			wrapper.le(columnName, map.get("remindend"));
		}


		int count = xiaochixinxiService.selectCount(wrapper);
		return R.ok().put("count", count);
	}
	
	
	/**
     * 前端智能排序
     */
	@IgnoreAuth
    @RequestMapping("/autoSort")
    public R autoSort(@RequestParam Map<String, Object> params,XiaochixinxiEntity xiaochixinxi, HttpServletRequest request,String pre){
        EntityWrapper<XiaochixinxiEntity> ew = new EntityWrapper<XiaochixinxiEntity>();
        Map<String, Object> newMap = new HashMap<String, Object>();
        Map<String, Object> param = new HashMap<String, Object>();
		Iterator<Map.Entry<String, Object>> it = param.entrySet().iterator();
		while (it.hasNext()) {
			Map.Entry<String, Object> entry = it.next();
			String key = entry.getKey();
			String newKey = entry.getKey();
			if (pre.endsWith(".")) {
				newMap.put(pre + newKey, entry.getValue());
			} else if (StringUtils.isEmpty(pre)) {
				newMap.put(newKey, entry.getValue());
			} else {
				newMap.put(pre + "." + newKey, entry.getValue());
			}
		}
		params.put("sort", "clicknum");
        params.put("order", "desc");
		PageUtils page = xiaochixinxiService.queryPage(params, MPUtil.sort(MPUtil.between(MPUtil.likeOrEq(ew, xiaochixinxi), params), params));
        return R.ok().put("data", page);
    }


}
