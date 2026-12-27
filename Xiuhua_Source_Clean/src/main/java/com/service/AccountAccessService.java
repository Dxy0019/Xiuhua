package com.service;

import com.entity.CustomerEntity;
import com.entity.TokenEntity;
import com.entity.UserEntity;
import com.utils.PasswordSecurity;
import com.utils.R;
import com.utils.TestPhoneOtp;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import java.util.Locale;
import javax.sql.DataSource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

/** State changes and token revocation share the service-layer transaction. */
@Service
public class AccountAccessService {
    private final JdbcTemplate db;
    private final TokenService tokens;
    private final CustomerService customers;
    private final LegalService legal;

    public AccountAccessService(DataSource source, TokenService tokens, CustomerService customers, LegalService legal) {
        this.db = new JdbcTemplate(source);
        this.tokens = tokens;
        this.customers = customers;
        this.legal = legal;
    }

    // Only fixed identifiers are used in SQL. Token realms retain their API names.
    public enum Account {
        ADMIN("users", "users", "username", "password"),
        CUSTOMER("customers", "yonghu", "gerenzhanghao", "mima");

        final String table, realm, login, password;
        Account(String table, String realm, String login, String password) {
            this.table = table;
            this.realm = realm;
            this.login = login;
            this.password = password;
        }
    }

    private record Credential(long id, String login, String password, String role) {
        boolean otp() { return login.toLowerCase(Locale.ROOT).startsWith(TestPhoneOtp.ACCOUNT_PREFIX); }
    }

    private Credential lock(Account account, Long id, String login) {
        String role = account == Account.ADMIN ? "role" : "'用户'";
        String sql = "SELECT id," + account.login + "," + account.password + "," + role +
            " FROM " + account.table + " WHERE " + (id == null ? account.login : "id") + "=? LIMIT 2 FOR UPDATE";
        List<Credential> result = db.query(sql, (rs, row) -> new Credential(
            rs.getLong(1), rs.getString(2), rs.getString(3), rs.getString(4)), id == null ? login : id);
        return result.size() == 1 ? result.get(0) : null;
    }

    private void writePassword(Account account, long id, String password) {
        int count = db.update("UPDATE " + account.table + " SET " + account.password + "=? WHERE id=?",
                PasswordSecurity.hash(password), id);
        if (count != 1) throw new IllegalStateException("Password change was not persisted");
    }

    private void revoke(Account account, long id) {
        db.update("DELETE FROM token WHERE tablename=? AND userid=?", account.realm, id);
    }

    public void registerCustomer(CustomerEntity user, LegalService.Terms terms) {
        if (!customers.insert(user)) throw new IllegalStateException("Customer creation failed");
        legal.acceptTerms(user.getId(), terms);
    }

    public String authenticateAdministrator(String login, String password) {
        return authenticate(Account.ADMIN, login, password, null);
    }

    public String authenticateCustomer(String login, String password, LegalService.Terms terms) {
        return authenticate(Account.CUSTOMER, login, password, terms);
    }

    /** Serialize legacy upgrades and token issuance with password changes and disablement. */
    private String authenticate(Account account, String login, String password, LegalService.Terms terms) {
        Credential user = lock(account, null, login);
        if (user == null || (account == Account.CUSTOMER && (user.otp() || disabled(user.id()))) ||
                !PasswordSecurity.matches(password, user.password())) return null;
        if (!PasswordSecurity.isHashed(user.password())) writePassword(account, user.id(), password);
        if (account == Account.CUSTOMER) legal.acceptTerms(user.id(), terms);
        return tokens.generateToken(user.id(), user.login(), account.realm, user.role());
    }

    public R changePassword(Account account, Long id, String current, String next) {
        if (id == null) return R.error(403, "无权限");
        Credential user = lock(account, id, null);
        boolean customer = account == Account.CUSTOMER;
        if (customer && user != null && user.otp()) return R.error(403, "验证码账号无需密码 / Пароль не нужен");
        if (user == null || !PasswordSecurity.matches(current, user.password()))
            return R.error(customer ? "原密码不正确 / Неверный текущий пароль" : "原密码不正确");
        if (!PasswordSecurity.validNewPassword(next))
            return R.error(customer ? "新密码需要8–72个字符 / Новый пароль: 8–72 символа" : "新密码需要8–72个字符");
        if (customer && PasswordSecurity.matches(next, user.password()))
            return R.error("新密码不能与原密码相同 / Выберите другой пароль");
        writePassword(account, id, next);
        revoke(account, id);
        return R.ok(customer ? "密码已修改，请重新登录 / Пароль изменён, войдите снова" : "密码已修改，请重新登录");
    }

    public R updateAdministrator(UserEntity user) {
        Long id = user.getId();
        if (id == null) return R.error(400, "请选择账号");
        if (lock(Account.ADMIN, id, null) == null) return R.error(404, "账号不存在");
        if (user.getRole()!=null && !"管理员".equals(user.getRole()))
            return R.error(400, "无效的管理员角色 / Недопустимая роль");
        String name = user.getUsername();
        if (name != null && (name.isBlank() || name.length() > 100)) return R.error(400, "账号格式无效");
        if (name != null && !db.queryForList("SELECT id FROM users WHERE username=? AND id<>? FOR UPDATE",
                Long.class, name, id).isEmpty()) return R.error("用户名已存在。");
        if (user.getPassword() != null && !user.getPassword().isEmpty()) {
            if (!PasswordSecurity.validNewPassword(user.getPassword())) return R.error("密码需要8–72个字符");
            writePassword(Account.ADMIN, id, user.getPassword());
        }
        db.update("UPDATE users SET username=COALESCE(?,username),role=COALESCE(?,role) WHERE id=?",
                name, user.getRole(), id);
        revoke(Account.ADMIN, id);
        return R.ok();
    }

    public R updateCustomerAsAdmin(CustomerEntity changes) {
        Long id = changes.getId();
        if (id == null) return R.error(400, "请选择账号");
        Credential current = lock(Account.CUSTOMER, id, null);
        if (current == null) return R.error(404, "账号不存在");
        String name = changes.getGerenzhanghao();
        if (name != null && !name.equals(current.login())) {
            if (name.length() > 100) return R.error(400,"账号格式无效 / Неверный логин");
            if (!db.queryForList("SELECT id FROM customers WHERE gerenzhanghao=? AND id<>? FOR UPDATE",
                    Long.class,name,id).isEmpty()) return R.error(409,"账号已存在 / Логин занят");
            if (name.isBlank() || current.otp() || name.toLowerCase(Locale.ROOT).startsWith(TestPhoneOtp.ACCOUNT_PREFIX))
                return R.error(400, "账号不可更改 / Логин изменить нельзя");
            if (db.queryForObject("SELECT EXISTS(SELECT 1 FROM reservations WHERE gerenzhanghao=?)",
                    Integer.class, current.login()) == 1) return R.error(409, "账号已有预约，不能更名 / Есть бронирования");
        }
        changes.setMima(null);
        if (!customers.updateById(changes)) throw new IllegalStateException("Profile update failed");
        revoke(Account.CUSTOMER, id);
        return R.ok();
    }

    // Deletion must never cascade into commerce records or leave legacy references orphaned.
    private static final String CUSTOMER_HISTORY =
        "COALESCE(a.money,0)<>0 OR EXISTS(SELECT 1 FROM orders WHERE userid=a.id) " +
        "OR EXISTS(SELECT 1 FROM xiuhua_orders WHERE user_id=a.id) " +
        "OR EXISTS(SELECT 1 FROM xiuhua_payment_attempts WHERE user_id=a.id) " +
        "OR EXISTS(SELECT 1 FROM xiuhua_points WHERE user_id=a.id) " +
        "OR EXISTS(SELECT 1 FROM chat WHERE userid=a.id) " +
        "OR EXISTS(SELECT 1 FROM address WHERE userid=a.id) " +
        "OR EXISTS(SELECT 1 FROM cart WHERE userid=a.id) " +
        "OR EXISTS(SELECT 1 FROM favorites WHERE userid=a.id) " +
        "OR EXISTS(SELECT 1 FROM reservations WHERE gerenzhanghao=a.gerenzhanghao) " +
        "OR EXISTS(SELECT 1 FROM xiuhua_disabled_accounts WHERE user_id=a.id) " +
        "OR EXISTS(SELECT 1 FROM xiuhua_order_history WHERE actor_type='customer' AND actor_id=a.id)";
    private static final String ADMIN_HISTORY =
        "EXISTS(SELECT 1 FROM chat WHERE adminid=a.id) " +
        "OR EXISTS(SELECT 1 FROM xiuhua_disabled_accounts WHERE disabled_by=a.id) " +
        "OR EXISTS(SELECT 1 FROM xiuhua_order_history WHERE actor_type='admin' AND actor_id=a.id)";

    public R deleteAccounts(Account account, Long[] ids, Long actor) {
        if (ids == null || ids.length == 0 || ids.length > 500 || Arrays.asList(ids).contains(null))
            return R.error(400, "请选择账号");
        if (actor == null || (account == Account.ADMIN && Arrays.asList(ids).contains(actor)))
            return R.error(403, "不允许删除当前账号 / Нельзя удалить текущий аккаунт");
        String keys = "(" + String.join(",", Collections.nCopies(ids.length, "?")) + ")";
        String target = account.table + " WHERE id IN " + keys;
        List<Long> locked = db.queryForList("SELECT id FROM " + target + " ORDER BY id FOR UPDATE", Long.class, (Object[]) ids);
        if (locked.size() != ids.length) return R.error(404, "账号不存在或重复 / Проверьте список аккаунтов");
        String history = account == Account.ADMIN ? ADMIN_HISTORY : CUSTOMER_HISTORY;
        if (db.queryForObject("SELECT EXISTS(SELECT 1 FROM " + account.table + " a WHERE a.id IN " + keys +
                " AND (" + history + "))", Integer.class, (Object[]) ids) == 1)
            return R.error(409, "账号存在关联记录，无法删除 / Есть связанные записи. Удаление невозможно");
        db.update("DELETE FROM token WHERE tablename='" + account.realm + "' AND userid IN " + keys, (Object[]) ids);
        if (db.update("DELETE FROM " + target, (Object[]) ids) != ids.length)
            throw new IllegalStateException("Account deletion incomplete");
        return R.ok();
    }

    public boolean disabled(Long id) {
        return db.queryForObject("SELECT COUNT(*) FROM xiuhua_disabled_accounts WHERE user_id = ?", Integer.class, id) > 0;
    }

    public boolean active(TokenEntity token) {
        if ("users".equals(token.getTablename())) {
            return db.queryForObject("SELECT COUNT(*) FROM users WHERE id=? AND username=? AND role=?",
                    Integer.class,token.getUserid(),token.getUsername(),token.getRole()) == 1;
        }
        return "yonghu".equals(token.getTablename()) && "用户".equals(token.getRole()) &&
            db.queryForObject("SELECT COUNT(*) FROM customers y LEFT JOIN xiuhua_disabled_accounts d ON y.id=d.user_id "+
                "WHERE y.id=? AND y.gerenzhanghao=? AND d.user_id IS NULL",
                Integer.class,token.getUserid(),token.getUsername()) == 1;
    }

    public void updateProfile(CustomerEntity changes) {
        db.update("UPDATE customers SET xingming=COALESCE(?,xingming),xingbie=COALESCE(?,xingbie),"+
            "shoujihaoma=COALESCE(?,shoujihaoma),xiangpian=COALESCE(?,xiangpian),"+
            "nianling=CASE WHEN ? THEN ? ELSE nianling END WHERE id=?",
            changes.getXingming(),changes.getXingbie(),changes.getShoujihaoma(),changes.getXiangpian(),
            changes.hasAgeValue(),changes.getNianling(),changes.getId());
    }

    public boolean updateDisabled(long id, boolean disabled, long actor) {
        if (db.queryForList("SELECT id FROM customers WHERE id=? FOR UPDATE", Long.class,id).isEmpty()) return false;
        if (disabled) {
            db.update("INSERT INTO xiuhua_disabled_accounts (user_id,disabled_by) VALUES (?,?) "+
                "ON DUPLICATE KEY UPDATE disabled_by=VALUES(disabled_by)",id,actor);
        } else {
            db.update("DELETE FROM xiuhua_disabled_accounts WHERE user_id=?",id);
        }
        revoke(Account.CUSTOMER, id);
        return true;
    }
}
