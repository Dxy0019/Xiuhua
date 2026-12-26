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
import com.entity.ReservationEntity;
import com.service.ReservationService;
import com.utils.PageUtils;
import com.utils.R;
import com.utils.MPUtil;

/**
 * 预约信息
 * 后端接口
 */
@RestController
@RequestMapping("/yuyuexinxi")
public class ReservationController {
    @Autowired
    private ReservationService reservationService;

    /**
     * 后端列表
     */
    @RequestMapping({"/page", "/list"})
    public R page(@RequestParam Map<String, Object> params,ReservationEntity yuyuexinxi,
		HttpServletRequest request){

		String tableName = request.getSession().getAttribute("tableName").toString();
		if(tableName.equals("yonghu")) {
			yuyuexinxi.setGerenzhanghao((String)request.getSession().getAttribute("username"));
		}
        EntityWrapper<ReservationEntity> ew = new EntityWrapper<ReservationEntity>();
        PageUtils page = reservationService.queryPage(params, MPUtil.sort(MPUtil.between(MPUtil.likeOrEq(ew, yuyuexinxi), params), params));

        return R.ok().put("data", page);
    }

    /**
     * 后端详情
     */
    @RequestMapping({"/info/{id}", "/detail/{id}"})
    public R info(@PathVariable("id") Long id){
        ReservationEntity yuyuexinxi = reservationService.selectById(id);
        return R.ok().put("data", yuyuexinxi);
    }

    /**
     * 后端保存
     */
    @org.springframework.web.bind.annotation.PostMapping({"/save", "/add"})
    public R save(@RequestBody ReservationEntity yuyuexinxi, HttpServletRequest request){
        yuyuexinxi.setId(null);

        reservationService.insert(yuyuexinxi);
        return R.ok();
    }

    /**
     * 修改
     */
    @org.springframework.web.bind.annotation.PostMapping("/update")
    public R update(@RequestBody ReservationEntity yuyuexinxi, HttpServletRequest request){

        reservationService.updateById(yuyuexinxi);
        return R.ok();
    }

    /**
     * 删除
     */
    @org.springframework.web.bind.annotation.PostMapping("/delete")
    public R delete(@RequestBody Long[] ids){
        reservationService.deleteBatchIds(Arrays.asList(ids));
        return R.ok();
    }

}
