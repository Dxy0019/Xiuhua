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
import java.util.regex.Pattern;
import java.util.concurrent.ThreadLocalRandom;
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
import org.springframework.web.bind.annotation.RequestMethod;
import com.baomidou.mybatisplus.mapper.EntityWrapper;
import com.baomidou.mybatisplus.mapper.Wrapper;
import com.annotation.IgnoreAuth;

import com.entity.YonghuEntity;
import com.entity.view.YonghuView;

import com.service.YonghuService;
import com.service.TokenService;
import com.utils.PageUtils;
import com.utils.R;
import com.utils.MD5Util;
import com.utils.MPUtil;
import com.utils.CommonUtil;
import com.utils.PasswordSecurity;
import com.utils.LoginThrottle;


/**
 * 用户
 * 后端接口
 * @author
 * @email
 * @date 2021-03-16 10:41:17
 */
@RestController
@RequestMapping("/yonghu")
public class YonghuController {
    @Autowired
    private YonghuService yonghuService;
    @Autowired private com.service.AccountAccessService access;

    @RequestMapping(value="/access/{id}", method=RequestMethod.POST)
    public R updateAccess(@PathVariable("id") Long id, @RequestBody Map<String,Boolean> body, HttpServletRequest request) {
        if (!"users".equals(request.getAttribute("tableName"))) return R.error(403,"无权限");
        Boolean disabled=body.get("disabled");
        if (disabled==null) return R.error(400,"缺少账号状态");
        Long actor=(Long)request.getAttribute("userId");
        if (!access.updateDisabled(id,disabled,actor)) return R.error(404,"账号不存在");
        java.util.logging.Logger.getLogger(YonghuController.class.getName()).info(
            "account policy actor="+actor+" account="+id+" disabled="+disabled);
        return R.ok();
    }

	@Autowired
	private TokenService tokenService;

    private static final Pattern ACCOUNT = Pattern.compile("^[\\p{L}\\p{N}_.@-]{3,32}$");
    private static final Pattern PHONE = Pattern.compile("^[+0-9()\\s-]{7,22}$");

    /** Customer login, POST only: do not put passwords into URLs or server access logs. */
    @IgnoreAuth
    @RequestMapping(value = "/login", method = RequestMethod.POST)
    public R login(String username, String password, HttpServletRequest request) {
        String account = username == null ? "" : username.trim();
        if (account.toLowerCase(java.util.Locale.ROOT).startsWith(com.utils.TestPhoneOtp.ACCOUNT_PREFIX)) return R.error(403, "请使用测试验证码登录 / Войдите по тестовому коду");
        if (account.length() > 100) return R.error(400, "账号格式无效 / Неверный логин");
        String source = "customer:ip:" + request.getRemoteAddr();
        String throttleKey = "customer:account:" + account.toLowerCase(java.util.Locale.ROOT);
        if (LoginThrottle.blocked(source, 30) || LoginThrottle.blocked(throttleKey)) return R.error(429, "尝试次数过多，请10分钟后再试 / Слишком много попыток");
        if (account.isEmpty() || password == null || password.isEmpty()) return R.error("请输入账号和密码 / Введите логин и пароль");
        YonghuEntity user = yonghuService.selectOne(new EntityWrapper<YonghuEntity>().eq("gerenzhanghao", account));
        if (user == null || access.disabled(user.getId()) || !PasswordSecurity.matches(password, user.getMima())) {
            LoginThrottle.fail(throttleKey);
            LoginThrottle.fail(source);
            return R.error("账号或密码不正确 / Неверный логин или пароль");
        }
        LoginThrottle.success(throttleKey);
        if (!PasswordSecurity.isHashed(user.getMima())) {
            user.setMima(PasswordSecurity.hash(password));
            yonghuService.updateById(user);
        }
        String token = tokenService.generateToken(user.getId(), user.getGerenzhanghao(), "yonghu", "用户");
        return R.ok().put("token", token);
    }

    /** Register a customer only; never bind financial or administrative fields from a public JSON body. */
    @IgnoreAuth
    @RequestMapping(value = "/register", method = RequestMethod.POST)
    public R register(@RequestBody YonghuEntity input) {
        String account = input.getGerenzhanghao() == null ? "" : input.getGerenzhanghao().trim();
        String name = input.getXingming() == null ? "" : input.getXingming().trim();
        String phone = input.getShoujihaoma() == null ? "" : input.getShoujihaoma().trim();
        if (account.toLowerCase(java.util.Locale.ROOT).startsWith(com.utils.TestPhoneOtp.ACCOUNT_PREFIX)) return R.error(403, "保留测试账号 / Зарезервировано");
        if (!ACCOUNT.matcher(account).matches()) return R.error("账号需为3–32位字母、数字或 . _ @ - / Проверьте логин");
        if (name.length() < 2 || name.length() > 60) return R.error("姓名需为2–60个字符 / Проверьте имя");
        if (!PHONE.matcher(phone).matches() || phone.replaceAll("\\D", "").length() < 7)
            return R.error("请输入有效手机号 / Укажите корректный телефон");
        if (!PasswordSecurity.validNewPassword(input.getMima()))
            return R.error("密码需要8–72个字符 / Пароль должен содержать 8–72 символа");
        if (yonghuService.selectOne(new EntityWrapper<YonghuEntity>().eq("gerenzhanghao", account)) != null)
            return R.error("账号已存在 / Логин уже занят");

        YonghuEntity user = new YonghuEntity();
        user.setId(System.currentTimeMillis() * 1000L + ThreadLocalRandom.current().nextInt(1000));
        user.setGerenzhanghao(account);
        user.setXingming(name);
        user.setShoujihaoma(phone);
        user.setMima(PasswordSecurity.hash(input.getMima()));
        user.setMoney(java.math.BigDecimal.ZERO);
        try {
            yonghuService.insert(user);
        } catch (org.springframework.dao.DuplicateKeyException ex) {
            return R.error("账号已存在 / Логин уже занят");
        }
        return R.ok("注册成功 / Регистрация завершена");
    }

    /** Logout must revoke the API token, not just the servlet session. */
    @RequestMapping(value = "/logout", method = {RequestMethod.GET, RequestMethod.POST})
    public R logout(HttpServletRequest request) {
        String token = request.getHeader("Token");
        if (token != null && !token.isEmpty()) {
            tokenService.delete(new EntityWrapper<com.entity.TokenEntity>().eq("token", token));
        }
        request.getSession().invalidate();
        return R.ok("退出成功 / Выход выполнен");
    }

    /** Only the current authenticated customer's data is returned. */
    @RequestMapping("/session")
    public R getCurrUser(HttpServletRequest request) {
        if (!"yonghu".equals(request.getAttribute("tableName"))) return R.error(403, "无权限 / Доступ запрещён");
        Long id = (Long) request.getAttribute("userId");
        YonghuEntity user = yonghuService.selectById(id);
        if (user == null) return R.error(401, "用户不存在 / Пользователь не найден");
        return R.ok().put("data", user);
    }

    /** The old unauthenticated reset-to-123456 endpoint was unsafe. Disabled until verified recovery is implemented. */
    @RequestMapping("/resetPass")
    public R resetPass() {
        return R.error(403, "请登录后修改密码；忘记密码请联系餐厅 / Для восстановления обратитесь в ресторан");
    }

    /** Change own password using the old password. No insecure unauthenticated reset. */
    @RequestMapping(value = "/changePassword", method = RequestMethod.POST)
    public R changePassword(@RequestBody Map<String, String> data, HttpServletRequest request) {
        if (!"yonghu".equals(request.getAttribute("tableName"))) return R.error(403, "无权限");
        Long id = (Long) request.getAttribute("userId");
        YonghuEntity user = yonghuService.selectById(id);
        if (user != null && user.getGerenzhanghao().startsWith(com.utils.TestPhoneOtp.ACCOUNT_PREFIX)) return R.error(403, "验证码账号无需密码 / Пароль не нужен");
        if (user == null || !PasswordSecurity.matches(data.get("currentPassword"), user.getMima()))
            return R.error("原密码不正确 / Неверный текущий пароль");
        String next = data.get("newPassword");
        if (!PasswordSecurity.validNewPassword(next)) return R.error("新密码需要8–72个字符 / Новый пароль: 8–72 символа");
        if (PasswordSecurity.matches(next, user.getMima())) return R.error("新密码不能与原密码相同 / Выберите другой пароль");
        user.setMima(PasswordSecurity.hash(next));
        yonghuService.updateById(user);
        tokenService.delete(new EntityWrapper<com.entity.TokenEntity>().eq("userid", id).eq("tablename", "yonghu"));
        request.getSession().invalidate();
        return R.ok("密码已修改，请重新登录 / Пароль изменён, войдите снова");
    }

    /**
     * 后端列表
     */
    @RequestMapping("/page")
    public R page(@RequestParam Map<String, Object> params,YonghuEntity yonghu,
		HttpServletRequest request){

        EntityWrapper<YonghuEntity> ew = new EntityWrapper<YonghuEntity>();
    	PageUtils page = yonghuService.queryPage(params, MPUtil.sort(MPUtil.between(MPUtil.likeOrEq(ew, yonghu), params), params));
		request.setAttribute("data", page);
        return R.ok().put("data", page);
    }

    /**
     * 前端列表
     */
    @RequestMapping("/list")
    public R list(@RequestParam Map<String, Object> params,YonghuEntity yonghu, HttpServletRequest request){
        EntityWrapper<YonghuEntity> ew = new EntityWrapper<YonghuEntity>();
    	PageUtils page = yonghuService.queryPage(params, MPUtil.sort(MPUtil.between(MPUtil.likeOrEq(ew, yonghu), params), params));
		request.setAttribute("data", page);
        return R.ok().put("data", page);
    }

	/**
     * 列表
     */
    @RequestMapping("/lists")
    public R list( YonghuEntity yonghu){
       	EntityWrapper<YonghuEntity> ew = new EntityWrapper<YonghuEntity>();
        ew.allEq(MPUtil.allEQMapPre( yonghu, "yonghu"));
        return R.ok().put("data", yonghuService.selectListView(ew));
    }

	 /**
     * 查询
     */
    @RequestMapping("/query")
    public R query(YonghuEntity yonghu){
        EntityWrapper< YonghuEntity> ew = new EntityWrapper< YonghuEntity>();
        ew.allEq(MPUtil.allEQMapPre( yonghu, "yonghu"));
		YonghuView yonghuView =  yonghuService.selectView(ew);
		return R.ok("查询用户成功").put("data", yonghuView);
    }

    /**
     * 后端详情
     */
    @RequestMapping("/info/{id}")
    public R info(@PathVariable("id") Long id, HttpServletRequest request){
        if (!canReadUser(id, request)) return R.error(403, "无权限 / Доступ запрещён");
        YonghuEntity yonghu = yonghuService.selectById(id);
        return R.ok().put("data", yonghu);
    }

    /**
     * 前端详情
     */
    @RequestMapping("/detail/{id}")
    public R detail(@PathVariable("id") Long id, HttpServletRequest request){
        if (!canReadUser(id, request)) return R.error(403, "无权限 / Доступ запрещён");
        YonghuEntity yonghu = yonghuService.selectById(id);
        return R.ok().put("data", yonghu);
    }




    private boolean canReadUser(Long id, HttpServletRequest request) {
        String table = (String) request.getAttribute("tableName");
        Long current = (Long) request.getAttribute("userId");
        return "users".equals(table) || ("yonghu".equals(table) && current != null && current.equals(id));
    }

    /**
     * 后端保存
     */
    @RequestMapping("/save")
    public R save(@RequestBody YonghuEntity yonghu, HttpServletRequest request){
    	yonghu.setId(new Date().getTime()+new Double(Math.floor(Math.random()*1000)).longValue());
    	//ValidatorUtils.validateEntity(yonghu);
    	YonghuEntity user = yonghuService.selectOne(new EntityWrapper<YonghuEntity>().eq("gerenzhanghao", yonghu.getGerenzhanghao()));
		if(user!=null) {
			return R.error("用户已存在");
		}

        if (!PasswordSecurity.validNewPassword(yonghu.getMima())) return R.error("密码需要8–72个字符");
        yonghu.setMima(PasswordSecurity.hash(yonghu.getMima()));
        yonghu.setId(new Date().getTime());
        yonghuService.insert(yonghu);
        return R.ok();
    }

    /**
     * 前端保存
     */
    @RequestMapping("/add")
    public R add(@RequestBody YonghuEntity yonghu, HttpServletRequest request){
    	yonghu.setId(new Date().getTime()+new Double(Math.floor(Math.random()*1000)).longValue());
    	//ValidatorUtils.validateEntity(yonghu);
    	YonghuEntity user = yonghuService.selectOne(new EntityWrapper<YonghuEntity>().eq("gerenzhanghao", yonghu.getGerenzhanghao()));
		if(user!=null) {
			return R.error("用户已存在");
		}

        if (!PasswordSecurity.validNewPassword(yonghu.getMima())) return R.error("密码需要8–72个字符");
        yonghu.setMima(PasswordSecurity.hash(yonghu.getMima()));
        yonghu.setId(new Date().getTime());
        yonghuService.insert(yonghu);
        return R.ok();
    }

    /**
     * 修改
     */
    @RequestMapping("/update")
    public R update(@RequestBody YonghuEntity yonghu, HttpServletRequest request){
        String table = (String) request.getAttribute("tableName");
        Long currentId = (Long) request.getAttribute("userId");
        if (!"users".equals(table) && (!"yonghu".equals(table) || currentId == null || !currentId.equals(yonghu.getId())))
            return R.error(403, "无权限修改此账号 / Нельзя изменить чужой профиль");
        if (!"users".equals(table)) {
            // Bind profile fields only. Wallet mutations require the transaction service.
            YonghuEntity current = yonghuService.selectById(currentId);
            if (current == null) return R.error(404, "账号不存在");
            current.setXingming(yonghu.getXingming() == null ? current.getXingming() : yonghu.getXingming());
            if (!current.getGerenzhanghao().startsWith(com.utils.TestPhoneOtp.ACCOUNT_PREFIX))
                current.setShoujihaoma(yonghu.getShoujihaoma() == null ? current.getShoujihaoma() : yonghu.getShoujihaoma());
            current.setXingbie(yonghu.getXingbie() == null ? current.getXingbie() : yonghu.getXingbie());
            current.setNianling(yonghu.getNianling() == null ? current.getNianling() : yonghu.getNianling());
            current.setShenfenzhenghaoma(yonghu.getShenfenzhenghaoma() == null ? current.getShenfenzhenghaoma() : yonghu.getShenfenzhenghaoma());
            String photo = yonghu.getXiangpian();
            if (photo != null && !photo.equals(current.getXiangpian())) {
                if (!photo.isEmpty() && !FileController.ownsAvatar(currentId, photo)) return R.error(400, "头像无效 / Неверное фото");
                current.setXiangpian(photo);
            }
            current.setMoney(null);
            current.setMima(null);
            yonghuService.updateById(current);
        } else {
            // Admin may update profile data; never accept a raw password in the old update route.
            yonghu.setMima(null);
            yonghuService.updateById(yonghu);
        }
        return R.ok();
    }


    /**
     * 删除
     */
    @RequestMapping("/delete")
    public R delete(@RequestBody Long[] ids){
        if (ids==null || ids.length==0 || Arrays.asList(ids).contains(null)) return R.error(400,"请选择账号");
        tokenService.delete(new EntityWrapper<com.entity.TokenEntity>().eq("tablename","yonghu").in("userid",Arrays.asList(ids)));
        yonghuService.deleteBatchIds(Arrays.asList(ids));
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

		Wrapper<YonghuEntity> wrapper = new EntityWrapper<YonghuEntity>();
		if(map.get("remindstart")!=null) {
			wrapper.ge(columnName, map.get("remindstart"));
		}
		if(map.get("remindend")!=null) {
			wrapper.le(columnName, map.get("remindend"));
		}


		int count = yonghuService.selectCount(wrapper);
		return R.ok().put("count", count);
	}




}
