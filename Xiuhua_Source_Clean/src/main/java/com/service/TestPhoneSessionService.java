package com.service;

import com.entity.CustomerEntity;
import com.entity.TokenEntity;
import com.utils.PasswordSecurity;
import com.utils.R;
import com.utils.TestPhoneOtp;
import java.util.Date;
import java.util.List;
import java.util.UUID;
import javax.sql.DataSource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

/** Local test only. Verify the challenge before creating an identity, terms record and session together. */
@Service
public class TestPhoneSessionService {
    private final TestPhoneOtp otp = new TestPhoneOtp();
    private final JdbcTemplate db;
    private final AccountAccessService access;
    private final TokenService tokens;
    private final LegalService legal;
    private record Identity(long id, String account, String phone) {}

    public TestPhoneSessionService(DataSource source, AccountAccessService access, TokenService tokens, LegalService legal) {
        this.db = new JdbcTemplate(source);
        this.access = access;
        this.tokens = tokens;
        this.legal = legal;
    }

    public TestPhoneOtp.Issued issue(String phone) {
        if (!TestPhoneOtp.enabled()) throw new IllegalStateException("OTP TEST disabled");
        return otp.issue(phone, System.currentTimeMillis());
    }

    public R verify(String phone, String challenge, String code, LegalService.Terms terms) {
        if (!TestPhoneOtp.enabled()) return R.error(403,"OTP TEST disabled");
        if (!otp.verify(phone, challenge, code, System.currentTimeMillis()))
            return R.error(400,"验证码无效、已过期或尝试次数过多 / Код неверен или истёк");
        String account = TestPhoneOtp.account(phone);
        // Never match or claim an ordinary account by phone number.
        List<Identity> matches = db.query("SELECT id,gerenzhanghao,shoujihaoma FROM customers " +
                "WHERE gerenzhanghao=? LIMIT 2 FOR UPDATE",
                (rs,row) -> new Identity(rs.getLong(1), rs.getString(2), rs.getString(3)), account);
        long userId;
        if (matches.isEmpty()) {
            CustomerEntity user = new CustomerEntity();
            user.setGerenzhanghao(account);
            user.setXingming("测试顾客 / Тестовый гость");
            user.setShoujihaoma(phone);
            user.setMima(PasswordSecurity.hash(UUID.randomUUID().toString()));
            user.setMoney(java.math.BigDecimal.ZERO);
            access.registerCustomer(user, terms);
            userId = user.getId();
        } else {
            Identity user = matches.get(0);
            if (matches.size() != 1 || !account.equals(user.account()) || !phone.equals(user.phone()))
                return R.error(409,"测试身份冲突，请联系管理员 / Конфликт тестового профиля");
            userId = user.id();
            if (access.disabled(userId)) return R.error(403,"账号不可用 / Аккаунт недоступен");
            legal.acceptTerms(userId, terms);
        }
        String token = TestPhoneOtp.token();
        Date expires = new Date(System.currentTimeMillis()+30L*24*60*60*1000);
        if (!tokens.insert(new TokenEntity(userId,account,"yonghu","用户",token,expires)))
            throw new IllegalStateException("Test session creation failed");
        return R.ok().put("token",token).put("userid",String.valueOf(userId)).put("account",account).put("expiresAt",expires.getTime());
    }
}
