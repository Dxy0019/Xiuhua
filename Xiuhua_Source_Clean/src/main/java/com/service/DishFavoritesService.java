package com.service;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.Set;
import javax.sql.DataSource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

/** Dish favorites are scoped to a verified customer. Other legacy saved objects are left intact. */
@Service
public class DishFavoritesService {
    private final JdbcTemplate db;

    public DishFavoritesService(DataSource source) { db = new JdbcTemplate(source); }

    public List<Map<String,Object>> findDishes(long user) {
        return db.queryForList(
            "SELECT d.id,d.id AS refid,'xiaochixinxi' AS tablename,d.xiaochimingcheng AS name,d.meishitupian AS picture " +
            "FROM dishes d WHERE EXISTS(SELECT 1 FROM favorites f WHERE f.userid=? AND " +
            "f.tablename='xiaochixinxi' AND f.refid=d.id) ORDER BY d.showcaseorder,d.id",user);
    }

    /** Serialize simultaneous tabs and retries without requiring a destructive deduplication migration. */
    public List<Map<String,Object>> updateDishes(long user, Set<Long> ids, boolean saved) {
        if (db.queryForList("SELECT id FROM customers WHERE id=? FOR UPDATE",Long.class,user).isEmpty()) {
            throw new IllegalStateException("Customer no longer exists");
        }
        if (!ids.isEmpty() && saved) {
            List<Object> args = new ArrayList<>();
            args.add(user);
            args.add(user);
            args.addAll(ids);
            db.update("INSERT INTO favorites(userid,refid,tablename,name,picture) " +
                "SELECT ?,d.id,'xiaochixinxi',LEFT(COALESCE(d.xiaochimingcheng,''),200)," +
                "LEFT(COALESCE(d.meishitupian,''),200) FROM dishes d " +
                "LEFT JOIN favorites f ON f.userid=? AND f.refid=d.id AND f.tablename='xiaochixinxi' " +
                "WHERE f.id IS NULL AND d.id IN (" + String.join(",",Collections.nCopies(ids.size(),"?")) + ")",
                args.toArray());
        } else if (!saved) {
            for (Long id : ids) db.update(
                "DELETE FROM favorites WHERE userid=? AND tablename='xiaochixinxi' AND refid=?", user,id);
        }
        return findDishes(user);
    }
}
