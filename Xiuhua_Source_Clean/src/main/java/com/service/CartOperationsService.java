package com.service;

import com.utils.PageUtils;
import com.utils.R;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import javax.sql.DataSource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

/** Thread-bound JDBC transaction supplied by spring-mybatis.xml for every service method. */
@Service
public class CartOperationsService {
    private final JdbcTemplate db;
    private static final String OWN = " FROM cart WHERE userid=? AND tablename='xiaochixinxi'";
    // Snapshot columns in cart are retained for removed items only. A single join refreshes the drawer.
    private static final String COLUMNS =
        "SELECT c.id,c.userid,c.tablename,c.goodid,c.buynumber,c.addtime," +
        "COALESCE(d.xiaochimingcheng,c.goodname) AS goodname,d.russianname," +
        "SUBSTRING_INDEX(d.meishitupian,',',1) AS picture,d.price,d.price AS discountprice," +
        "IF(d.price IS NULL OR d.price<0,1,0) AS unavailable,s.available AS stock " +
        "FROM cart c LEFT JOIN dishes d ON d.id=c.goodid LEFT JOIN xiuhua_stock s ON s.dish_id=c.goodid ";

    public CartOperationsService(DataSource source) { db = new JdbcTemplate(source); }

    public PageUtils findPage(long user, Long row, Long dish, int page, int limit) {
        String where = " WHERE c.userid=? AND c.tablename='xiaochixinxi'";
        List<Object> args = new ArrayList<>();
        args.add(user);
        if (row != null) { where += " AND c.id=?"; args.add(row); }
        if (dish != null) { where += " AND c.goodid=?"; args.add(dish); }
        int count = db.queryForObject("SELECT COUNT(*) FROM cart c" + where, Integer.class, args.toArray());
        args.add(limit);
        args.add((page - 1) * limit);
        List<Map<String,Object>> rows = db.queryForList(COLUMNS + where + " ORDER BY c.id LIMIT ? OFFSET ?", args.toArray());
        return new PageUtils(rows, count, limit, page);
    }

    private static R missing() { return R.error(404, "购物车记录不存在 / Позиция не найдена"); }

    private static R changed() {
        return R.error(409, "数量已变化，请核对后重试 / Количество изменилось. Проверьте корзину");
    }

    private boolean lockCustomer(long user) {
        return !db.queryForList("SELECT id FROM customers WHERE id=? FOR UPDATE", Long.class, user).isEmpty();
    }

    // Include the cart in the mutation transaction. Clients never have to guess
    // whether the write failed or only a subsequent refresh failed.
    private R snapshot(long user) {
        return R.ok().put("data", findPage(user, null, null, 1, 500));
    }

    public R updateItem(long user, Long row, Long dish, int quantity, Long expected) {
        if (quantity < 1 || quantity > 99) throw new IllegalArgumentException();
        // Serialize two simultaneous first additions even when the cart has no rows yet.
        if (!lockCustomer(user)) return missing();
        if (row != null) {
            List<Long> ids = db.queryForList("SELECT goodid" + OWN + " AND id=?", Long.class, user, row);
            if (ids.isEmpty() || (dish != null && !dish.equals(ids.get(0)))) return missing();
            dish = ids.get(0);
        }
        if (dish == null) throw new IllegalArgumentException();
        List<Map<String,Object>> catalog = db.queryForList(
            "SELECT price,xiaochimingcheng,LEFT(SUBSTRING_INDEX(meishitupian,',',1),200) AS photo " +
            "FROM dishes WHERE id=? AND price>=0 FOR UPDATE", dish);
        if (catalog.isEmpty()) return R.error(409, "菜品不可用 / Блюдо недоступно");
        Map<String,Object> item = catalog.get(0);
        List<Long> stock = db.queryForList("SELECT available FROM xiuhua_stock WHERE dish_id=? FOR UPDATE", Long.class, dish);
        // Current read after taking the catalog lock, in checkout's lock order. The
        // customer lock above serializes additions of different dishes at the limit.
        List<Map<String,Object>> current = db.queryForList("SELECT id,buynumber" + OWN +
            " AND goodid=?" + (row == null ? "" : " AND id=?") + " ORDER BY id LIMIT 1 FOR UPDATE",
            row == null ? new Object[]{user,dish} : new Object[]{user,dish,row});
        int previous = 0;
        if (row != null && current.isEmpty()) return missing();
        if (!current.isEmpty()) {
            previous = ((Number) current.get(0).get("buynumber")).intValue();
            if (expected != null && (row == null || expected.longValue() != previous)) return changed();
            if (row == null) quantity += previous;
            row = ((Number) current.get(0).get("id")).longValue();
        }
        if (quantity < 1 || quantity > 99) return R.error(400, "数量限 1–99 / Количество от 1 до 99");
        // A reduction must remain possible even when several more taps are needed.
        if (!stock.isEmpty() && quantity > previous && stock.get(0) < quantity)
            return R.error(409, "库存不足，请减少数量 / Недостаточно порций. Уменьшите количество");
        Object price = item.get("price"), name = item.get("xiaochimingcheng"), photo = item.get("photo");
        if (row == null) {
            if (db.queryForList("SELECT id" + OWN + " ORDER BY id LIMIT ? FOR UPDATE",
                    Long.class,user,CheckoutQuote.MAX_LINES).size() >= CheckoutQuote.MAX_LINES)
                return R.error(409, "每笔订单最多 30 种菜品，请先移除其他菜品 / Не более 30 разных блюд. Удалите лишние позиции");
            db.update("INSERT INTO cart(userid,tablename,goodid,goodname,picture,buynumber,price,discountprice) " +
                "VALUES (?,'xiaochixinxi',?,?,?,?,?,?)", user,dish,name,photo,quantity,price,price);
        } else {
            db.update("UPDATE cart SET goodname=?,picture=?,buynumber=?,price=?,discountprice=? " +
                "WHERE id=? AND userid=? AND goodid=? AND tablename='xiaochixinxi'",
                name,photo,quantity,price,price,row,user,dish);
        }
        return snapshot(user);
    }

    public R deleteItems(long user, Map<Long,Long> expected) {
        if (expected.isEmpty() || expected.size() > 500) throw new IllegalArgumentException();
        if (!lockCustomer(user)) return missing();
        String where = OWN + " AND id IN (" + String.join(",", Collections.nCopies(expected.size(), "?")) + ")";
        List<Object> args = new ArrayList<>();
        args.add(user);
        args.addAll(expected.keySet());
        List<Map<String,Object>> owned = db.queryForList("SELECT id,buynumber" + where + " ORDER BY id FOR UPDATE", args.toArray());
        if (owned.size() != expected.size()) return missing();
        for (Map<String,Object> row : owned) {
            Long quantity = expected.get(((Number) row.get("id")).longValue());
            if (quantity != null && quantity.longValue() != ((Number) row.get("buynumber")).longValue()) return changed();
        }
        if (db.update("DELETE" + where, args.toArray()) != owned.size()) throw new IllegalStateException("Cart changed");
        return snapshot(user);
    }
}
