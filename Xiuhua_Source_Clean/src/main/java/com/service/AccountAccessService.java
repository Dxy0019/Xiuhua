package com.service;

import com.entity.TokenEntity;
import javax.sql.DataSource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

/** State changes and token revocation share the service-layer transaction. */
@Service
public class AccountAccessService {
    private final JdbcTemplate db;
    public AccountAccessService(DataSource source) { db = new JdbcTemplate(source); }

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

    public void updateProfile(com.entity.CustomerEntity changes) {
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
        db.update("DELETE FROM token WHERE tablename='yonghu' AND userid=?",id);
        return true;
    }
}
