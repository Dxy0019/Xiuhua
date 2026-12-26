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
    private static final String COLUMNS = "SELECT id,userid,tablename,goodid,goodname,picture,buynumber,price,discountprice,addtime";

    public CartOperationsService(DataSource source) { db = new JdbcTemplate(source); }

    public PageUtils findPage(long user, Long row, Long dish, int page, int limit) {
        String where = OWN;
        List<Object> args = new ArrayList<>();
        args.add(user);
        if (row != null) { where += " AND id=?"; args.add(row); }
        if (dish != null) { where += " AND goodid=?"; args.add(dish); }
        int count = db.queryForObject("SELECT COUNT(*)" + where, Integer.class, args.toArray());
        args.add(limit);
        args.add((page - 1) * limit);
        List<Map<String,Object>> rows = db.queryForList(COLUMNS + where + " ORDER BY id LIMIT ? OFFSET ?", args.toArray());
        return new PageUtils(rows, count, limit, page);
    }

    private static R missing() { return R.error(404, "购物车记录不存在 / Позиция не найдена"); }

    public R updateItem(long user, Long row, Long dish, int quantity) {
        if (quantity < 1 || quantity > 99) throw new IllegalArgumentException();
        // Serialize two simultaneous first additions even when the cart has no rows yet.
        if (db.queryForList("SELECT id FROM yonghu WHERE id=? FOR UPDATE", Long.class, user).isEmpty()) return missing();
        if (row != null) {
            List<Long> ids = db.queryForList("SELECT goodid" + OWN + " AND id=?", Long.class, user, row);
            if (ids.isEmpty() || (dish != null && !dish.equals(ids.get(0)))) return missing();
            dish = ids.get(0);
        }
        if (dish == null) throw new IllegalArgumentException();
        List<Map<String,Object>> catalog = db.queryForList(
            "SELECT price,xiaochimingcheng,LEFT(SUBSTRING_INDEX(meishitupian,',',1),200) AS photo " +
            "FROM xiaochixinxi WHERE id=? AND price>=0 FOR UPDATE", dish);
        if (catalog.isEmpty()) return R.error(409, "菜品不可用 / Блюдо недоступно");
        Map<String,Object> item = catalog.get(0);
        List<Integer> stock = db.queryForList("SELECT available FROM xiuhua_stock WHERE dish_id=? FOR UPDATE", Integer.class, dish);
        if (row == null) {
            List<Map<String,Object>> current = db.queryForList("SELECT id,buynumber" + OWN +
                    " AND goodid=? ORDER BY id LIMIT 1 FOR UPDATE", user, dish);
            if (!current.isEmpty()) {
                row = ((Number) current.get(0).get("id")).longValue();
                quantity += ((Number) current.get(0).get("buynumber")).intValue();
            }
        }
        if (quantity < 1 || quantity > 99) return R.error(400, "数量限 1–99 / Количество от 1 до 99");
        if (!stock.isEmpty() && stock.get(0) < quantity) return R.error(409, "库存不足 / Недостаточно товара");
        Object price = item.get("price"), name = item.get("xiaochimingcheng"), photo = item.get("photo");
        if (row == null) {
            db.update("INSERT INTO cart(userid,tablename,goodid,goodname,picture,buynumber,price,discountprice) " +
                "VALUES (?,'xiaochixinxi',?,?,?,?,?,?)", user,dish,name,photo,quantity,price,price);
        } else {
            if (db.queryForList("SELECT id" + OWN + " AND id=? AND goodid=? FOR UPDATE",
                    Long.class,user,row,dish).isEmpty()) return missing();
            db.update("UPDATE cart SET goodname=?,picture=?,buynumber=?,price=?,discountprice=? " +
                "WHERE id=? AND userid=? AND goodid=? AND tablename='xiaochixinxi'",
                name,photo,quantity,price,price,row,user,dish);
        }
        return R.ok();
    }

    public R deleteItems(long user, List<Long> ids) {
        if (ids.isEmpty() || ids.size() > 500) throw new IllegalArgumentException();
        String where = OWN + " AND id IN (" + String.join(",", Collections.nCopies(ids.size(), "?")) + ")";
        List<Object> args = new ArrayList<>();
        args.add(user);
        args.addAll(ids);
        List<Long> owned = db.queryForList("SELECT id" + where + " ORDER BY id FOR UPDATE", Long.class,args.toArray());
        if (owned.size() != ids.size()) return missing();
        if (db.update("DELETE" + where, args.toArray()) != owned.size()) throw new IllegalStateException("Cart changed");
        return R.ok();
    }
}
