package com.controller;
import com.service.AccountAccessService;
import com.service.AccountAccessService.Account;
import java.util.Map;
import javax.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import com.annotation.IgnoreAuth;
import com.baomidou.mybatisplus.mapper.EntityWrapper;
import com.entity.TokenEntity;
import com.entity.UserEntity;
import com.service.TokenService;
import com.service.UserService;
import com.utils.MPUtil;
import com.utils.PageUtils;
import com.utils.R;
import com.utils.PasswordSecurity;
import com.utils.LoginThrottle;
/**
 * 登录相关
 */
@RequestMapping("users")
@RestController
public class UserController{

    @Autowired
    private AccountAccessService access;

    @Autowired
    private UserService userService;

    @Autowired
    private TokenService tokenService;

    /** Administrator login; legacy plaintext passwords are upgraded on successful login. */
    @IgnoreAuth
    @PostMapping(value = "/login")
    public R login(String username, String password, HttpServletRequest request) {
        String account = username == null ? "" : username.trim();
        if (account.length() > 100) return R.error(400, "账号格式无效 / Неверный логин");
        String source = "admin:ip:" + request.getRemoteAddr();
        String key = "admin:account:" + account.toLowerCase(java.util.Locale.ROOT);
        if (LoginThrottle.blocked(source, 30) || LoginThrottle.blocked(key)) return R.error(429, "尝试次数过多，请稍后再试");
        String token = access.authenticate(Account.ADMIN, account, password);
        if (token == null) {
            LoginThrottle.fail(key);
            LoginThrottle.fail(source);
            return R.error("账号或密码不正确");
        }
        LoginThrottle.success(key);
        return R.ok().put("token", token);
    }

    /** Public administrator registration is prohibited. */
    @IgnoreAuth
    @PostMapping(value = "/register")
    public R register(@RequestBody UserEntity user) {
        return R.error(403, "管理员账号不可公开注册");
    }

    @RequestMapping(value = "/logout", method = {org.springframework.web.bind.annotation.RequestMethod.GET, org.springframework.web.bind.annotation.RequestMethod.POST})
    public R logout(HttpServletRequest request) {
        String token = request.getHeader("Token");
        if (token != null && !token.isEmpty()) {
            tokenService.delete(new EntityWrapper<TokenEntity>().eq("token", token));
        }
        request.getSession().invalidate();
        return R.ok("退出成功");
    }

    /** The legacy public reset-to-123456 endpoint is intentionally disabled. */
    @RequestMapping(value = "/resetPass")
    public R resetPass() {
        return R.error(403, "请联系管理员进行安全密码重置");
    }

    @PostMapping(value = "/changePassword")
    public R changePassword(@RequestBody Map<String, String> data, HttpServletRequest request) {
        if (!"users".equals(request.getAttribute("tableName"))) return R.error(403, "无权限");
        Long id = (Long) request.getAttribute("userId");
        R result = access.changePassword(Account.ADMIN, id, data.get("currentPassword"), data.get("newPassword"));
        if (Integer.valueOf(0).equals(result.get("code"))) request.getSession().invalidate();
        return result;
    }

    /**
     * 列表
     */
    @RequestMapping("/page")
    public R page(@RequestParam Map<String, Object> params,UserEntity user){
        EntityWrapper<UserEntity> ew = new EntityWrapper<UserEntity>();
        PageUtils page = userService.queryPage(params, MPUtil.sort(MPUtil.between(MPUtil.allLike(ew, user), params), params));
        return R.ok().put("data", page);
    }

    /**
     * 列表
     */
    @RequestMapping("/list")
    public R list( UserEntity user){
           EntityWrapper<UserEntity> ew = new EntityWrapper<>(user);
        return R.ok().put("data", userService.selectList(ew));
    }

    /**
     * 信息
     */
    @RequestMapping("/info/{id}")
    public R info(@PathVariable("id") String id){
        UserEntity user = userService.selectById(id);
        return R.ok().put("data", user);
    }

    /**
     * 获取用户的session用户信息
     */
    @RequestMapping("/session")
    public R getCurrUser(HttpServletRequest request){
        Long id = (Long)request.getAttribute("userId");
        UserEntity user = userService.selectById(id);
        return R.ok().put("data", user);
    }

    /**
     * 保存
     */
    @PostMapping("/save")
    public R save(@RequestBody UserEntity user){

        if(userService.selectOne(new EntityWrapper<UserEntity>().eq("username", user.getUsername())) !=null) {
            return R.error("用户已存在");
        }
        if (!PasswordSecurity.validNewPassword(user.getPassword())) return R.error("密码需要8–72个字符");
        user.setPassword(PasswordSecurity.hash(user.getPassword()));
        userService.insert(user);
        return R.ok();
    }

    /**
     * 修改
     */
    @PostMapping("/update")
    public R update(@RequestBody UserEntity user) {
        return access.updateAdministrator(user);
    }

    @PostMapping("/delete")
    public R delete(@RequestBody Long[] ids, HttpServletRequest request) {
        return access.deleteAccounts(Account.ADMIN, ids, (Long) request.getAttribute("userId"));
    }
}
