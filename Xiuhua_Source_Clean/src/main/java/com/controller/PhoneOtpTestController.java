package com.controller;

import com.annotation.IgnoreAuth;
import com.baomidou.mybatisplus.mapper.EntityWrapper;
import com.entity.TokenEntity;
import com.entity.YonghuEntity;
import com.service.TokenService;
import com.service.YonghuService;
import com.utils.PasswordSecurity;
import com.utils.R;
import com.utils.TestPhoneOtp;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;
import javax.servlet.http.HttpServletRequest;
import javax.servlet.http.HttpServletResponse;
import java.util.Date;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ThreadLocalRandom;

@RestController
@RequestMapping("/phone-test")
public class PhoneOtpTestController {
    @Autowired private YonghuService users;
    @Autowired private TokenService tokens;
    @Autowired private com.service.AccountAccessService access;
    private final TestPhoneOtp otp = new TestPhoneOtp();
    private boolean permitted(HttpServletRequest request, HttpServletResponse response) {
        response.setHeader("Cache-Control", "no-store");
        return TestPhoneOtp.enabled() && TestPhoneOtp.localHost(request.getServerName());
    }
    @IgnoreAuth
    @RequestMapping(value="/send", method=RequestMethod.POST)
    public R send(@RequestBody Map<String,String> input, HttpServletRequest request, HttpServletResponse response) {
        if (!permitted(request,response)) return R.error(403,"OTP TEST disabled");
        try {
            TestPhoneOtp.Issued issued = otp.issue(TestPhoneOtp.normalize(input.get("phone")),System.currentTimeMillis());
            return R.ok().put("challengeId",issued.id).put("testCode",issued.code).put("expiresIn",300).put("resendAfter",60);
        } catch (IllegalArgumentException ex) { return R.error(400,ex.getMessage()); }
          catch (IllegalStateException ex) { return R.error(429,ex.getMessage()); }
    }
    @IgnoreAuth
    @RequestMapping(value="/verify", method=RequestMethod.POST)
    public synchronized R verify(@RequestBody Map<String,String> input, HttpServletRequest request, HttpServletResponse response) {
        if (!permitted(request,response)) return R.error(403,"OTP TEST disabled");
        String phone = TestPhoneOtp.normalize(input.get("phone"));
        if (!otp.verify(phone,input.get("challengeId"),input.get("code"),System.currentTimeMillis()))
            return R.error(400,"验证码无效、已过期或尝试次数过多 / Код неверен или истёк");
        // Reserved test identity: never find or claim a legacy customer by unverified phone.
        String account = TestPhoneOtp.account(phone);
        YonghuEntity user = users.selectOne(new EntityWrapper<YonghuEntity>().eq("gerenzhanghao",account));
        if (user == null) {
            user = new YonghuEntity();
            user.setId(System.currentTimeMillis()*1000L + ThreadLocalRandom.current().nextInt(1000));
            user.setGerenzhanghao(account);
            user.setXingming("测试顾客 / Тестовый гость");
            user.setShoujihaoma(phone);
            user.setMima(PasswordSecurity.hash(UUID.randomUUID().toString()));
            user.setMoney(java.math.BigDecimal.ZERO);
            if (!users.insert(user)) return R.error("测试用户创建失败 / Ошибка создания профиля");
        } else if (!phone.equals(user.getShoujihaoma())) {
            return R.error(409,"测试身份冲突，请联系管理员 / Конфликт тестового профиля");
        }
        if (access.disabled(user.getId())) return R.error(403,"账号不可用 / Аккаунт недоступен");
        String token = TestPhoneOtp.token();
        Date expires = new Date(System.currentTimeMillis()+30L*24*60*60*1000);
        // Separate token row for each browser; existing payment/cart endpoints use the same auth interceptor.
        if (!tokens.insert(new TokenEntity(user.getId(),account,"yonghu","用户",token,expires)))
            return R.error("登录会话创建失败 / Ошибка сессии");
        return R.ok().put("token",token).put("userid",String.valueOf(user.getId())).put("account",account).put("expiresAt",expires.getTime());
    }
}
