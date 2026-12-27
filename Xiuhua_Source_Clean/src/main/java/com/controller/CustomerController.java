package com.controller;

import com.service.AccountAccessService;
import com.service.LegalService.Terms;
import com.service.AccountAccessService.Account;
import java.util.Map;
import java.util.regex.Pattern;
import javax.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.bind.annotation.RequestMethod;
import com.baomidou.mybatisplus.mapper.EntityWrapper;
import com.annotation.IgnoreAuth;
import com.entity.CustomerEntity;
import com.service.CustomerService;
import com.service.TokenService;
import com.utils.PageUtils;
import com.utils.R;
import com.utils.MPUtil;
import com.utils.PasswordSecurity;
import com.utils.LoginThrottle;
/**
 * 用户
 * 后端接口
 */
@RestController
@RequestMapping("/yonghu")
public class CustomerController {
    @Autowired
    private CustomerService customerService;
    @Autowired private AccountAccessService access;

    @RequestMapping(value="/access/{id}", method=RequestMethod.POST)
    public R updateAccess(@PathVariable("id") Long id, @RequestBody Map<String,Boolean> body, HttpServletRequest request) {
        if (!"users".equals(request.getAttribute("tableName"))) return R.error(403,"无权限");
        Boolean disabled=body.get("disabled");
        if (disabled==null) return R.error(400,"缺少账号状态");
        Long actor=(Long)request.getAttribute("userId");
        if (!access.updateDisabled(id,disabled,actor)) return R.error(404,"账号不存在");
        java.util.logging.Logger.getLogger(CustomerController.class.getName()).info(
            "account policy actor="+actor+" account="+id+" disabled="+disabled);
        return R.ok();
    }

	@Autowired
	private TokenService tokenService;

    private static final Pattern ACCOUNT = Pattern.compile("^[\\p{L}\\p{N}_.@-]{3,32}$");

    /** Customer login, POST only: do not put passwords into URLs or server access logs. */
    @IgnoreAuth
    @RequestMapping(value = "/login", method = RequestMethod.POST)
    public R login(String username, String password, HttpServletRequest request) {
        Terms terms;
        try { terms = new Terms(request.getParameter("termsVersion"), request.getParameter("legalLanguage")); }
        catch (IllegalArgumentException ex) { return R.error(400, ex.getMessage()); }
        String account = username == null ? "" : username.trim();
        if (account.toLowerCase(java.util.Locale.ROOT).startsWith(com.utils.TestPhoneOtp.ACCOUNT_PREFIX)) return R.error(403, "请使用测试验证码登录 / Войдите по тестовому коду");
        if (account.length() > 100) return R.error(400, "账号格式无效 / Неверный логин");
        String source = "customer:ip:" + request.getRemoteAddr();
        String throttleKey = "customer:account:" + account.toLowerCase(java.util.Locale.ROOT);
        if (LoginThrottle.blocked(source, 30) || LoginThrottle.blocked(throttleKey)) return R.error(429, "尝试次数过多，请10分钟后再试 / Слишком много попыток");
        if (account.isEmpty() || password == null || password.isEmpty()) return R.error("请输入账号和密码 / Введите логин и пароль");
        String token = access.authenticateCustomer(account, password, terms);
        if (token == null) {
            LoginThrottle.fail(throttleKey);
            LoginThrottle.fail(source);
            return R.error("账号或密码不正确 / Неверный логин или пароль");
        }
        LoginThrottle.success(throttleKey);
        return R.ok().put("token", token);
    }

    public record Registration(String gerenzhanghao, String xingming, String shoujihaoma, String mima,
                               String termsVersion, String legalLanguage) {}

    /** Register a customer only; never bind financial or administrative fields from a public JSON body. */
    @IgnoreAuth
    @RequestMapping(value = "/register", method = RequestMethod.POST)
    public R register(@RequestBody Registration input) {
        Terms terms;
        try { terms = new Terms(input.termsVersion(), input.legalLanguage()); }
        catch (IllegalArgumentException ex) { return R.error(400, ex.getMessage()); }
        String account = input.gerenzhanghao() == null ? "" : input.gerenzhanghao().trim();
        String name = input.xingming() == null ? "" : input.xingming().trim();
        String phone = input.shoujihaoma() == null ? "" : input.shoujihaoma().trim();
        if (account.toLowerCase(java.util.Locale.ROOT).startsWith(com.utils.TestPhoneOtp.ACCOUNT_PREFIX)) return R.error(403, "保留测试账号 / Зарезервировано");
        if (!ACCOUNT.matcher(account).matches()) return R.error("账号需为3–32位字母、数字或 . _ @ - / Проверьте логин");
        if (name.length() < 2 || name.length() > 60) return R.error("姓名需为2–60个字符 / Проверьте имя");
        try { phone = com.utils.RussianPhone.normalize(phone); }
        catch (IllegalArgumentException ex) { return R.error(400, ex.getMessage()); }
        if (!PasswordSecurity.validNewPassword(input.mima()))
            return R.error("密码需要8–72个字符 / Пароль должен содержать 8–72 символа");
        if (customerService.selectOne(new EntityWrapper<CustomerEntity>().eq("gerenzhanghao", account)) != null)
            return R.error("账号已存在 / Логин уже занят");

        CustomerEntity user = new CustomerEntity();

        user.setGerenzhanghao(account);
        user.setXingming(name);
        user.setShoujihaoma(phone);
        user.setMima(PasswordSecurity.hash(input.mima()));
        user.setMoney(java.math.BigDecimal.ZERO);
        try {
            access.registerCustomer(user, terms);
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
        CustomerEntity user = customerService.selectById(id);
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
        R result = access.changePassword(Account.CUSTOMER, id, data.get("currentPassword"), data.get("newPassword"));
        if (Integer.valueOf(0).equals(result.get("code"))) request.getSession().invalidate();
        return result;
    }

    /**
     * 后端列表
     */
    @RequestMapping({"/page", "/list"})
    public R page(@RequestParam Map<String, Object> params,CustomerEntity yonghu,
		HttpServletRequest request){

        EntityWrapper<CustomerEntity> ew = new EntityWrapper<CustomerEntity>();
        PageUtils page = customerService.queryPage(params, MPUtil.sort(MPUtil.between(MPUtil.likeOrEq(ew, yonghu), params), params));

        return R.ok().put("data", page);
    }

    /**
     * 后端详情
     */
    @RequestMapping({"/info/{id}", "/detail/{id}"})
    public R info(@PathVariable("id") Long id, HttpServletRequest request){
        if (!canReadUser(id, request)) return R.error(403, "无权限 / Доступ запрещён");
        CustomerEntity yonghu = customerService.selectById(id);
        return R.ok().put("data", yonghu);
    }

    private boolean canReadUser(Long id, HttpServletRequest request) {
        String table = (String) request.getAttribute("tableName");
        Long current = (Long) request.getAttribute("userId");
        return "users".equals(table) || ("yonghu".equals(table) && current != null && current.equals(id));
    }

    private void normalizeAdminPhone(CustomerEntity user) {
        String value = user.getShoujihaoma();
        if (value != null) user.setShoujihaoma(value.trim().isEmpty() ? "" : com.utils.RussianPhone.normalize(value));
    }

    /**
     * 后端保存
     */
    @org.springframework.web.bind.annotation.PostMapping({"/save", "/add"})
    public R save(@RequestBody CustomerEntity yonghu, HttpServletRequest request){
        yonghu.setId(null);

        CustomerEntity user = customerService.selectOne(new EntityWrapper<CustomerEntity>().eq("gerenzhanghao", yonghu.getGerenzhanghao()));
		if(user!=null) {
			return R.error("用户已存在");
		}

        try { normalizeAdminPhone(yonghu); }
        catch (IllegalArgumentException ex) { return R.error(400, ex.getMessage()); }
        if (!PasswordSecurity.validNewPassword(yonghu.getMima())) return R.error("密码需要8–72个字符");
        yonghu.setMima(PasswordSecurity.hash(yonghu.getMima()));

        customerService.insert(yonghu);
        return R.ok();
    }

    /**
     * 修改
     */
    @org.springframework.web.bind.annotation.PostMapping("/update")
    public R update(@RequestBody CustomerEntity yonghu, HttpServletRequest request){
        String table = (String) request.getAttribute("tableName");
        Long currentId = (Long) request.getAttribute("userId");
        if (!"users".equals(table) && (!"yonghu".equals(table) || currentId == null || !currentId.equals(yonghu.getId())))
            return R.error(403, "无权限修改此账号 / Нельзя изменить чужой профиль");
        if (!"users".equals(table)) {
            // Bind profile fields only. Wallet mutations require the transaction service.
            CustomerEntity current = customerService.selectById(currentId);
            if (current == null) return R.error(404, "账号不存在");
            if (current.getGerenzhanghao().startsWith(com.utils.TestPhoneOtp.ACCOUNT_PREFIX)) {
                yonghu.setShoujihaoma(null);
            } else if (yonghu.getShoujihaoma() != null) {
                try { yonghu.setShoujihaoma(com.utils.RussianPhone.normalize(yonghu.getShoujihaoma())); }
                catch (IllegalArgumentException ex) { return R.error(400, ex.getMessage()); }
            }
            Integer age = yonghu.getNianling();
            if (age != null && (age < 1 || age > 120)) return R.error(400, "年龄应在1–120岁之间 / Возраст от 1 до 120 лет");
            String photo = yonghu.getXiangpian();
            if (photo != null && !photo.equals(current.getXiangpian())) {
                if (!photo.isEmpty() && !FileController.ownsAvatar(currentId, photo)) return R.error(400, "头像无效 / Неверное фото");
            }
            access.updateProfile(yonghu);
        } else {
            // Admin may update profile data; never accept a raw password in the old update route.
            try { normalizeAdminPhone(yonghu); }
            catch (IllegalArgumentException ex) { return R.error(400, ex.getMessage()); }
            return access.updateCustomerAsAdmin(yonghu);
        }
        return R.ok();
    }

    /**
     * 删除
     */
    @org.springframework.web.bind.annotation.PostMapping("/delete")
    public R delete(@RequestBody Long[] ids, HttpServletRequest request) {
        return access.deleteAccounts(Account.CUSTOMER, ids, (Long) request.getAttribute("userId"));
    }
}
