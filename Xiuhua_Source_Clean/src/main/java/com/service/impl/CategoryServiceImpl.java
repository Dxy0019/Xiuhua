package com.service.impl;

import com.baomidou.mybatisplus.service.impl.ServiceImpl;
import com.dao.CategoryDao;
import com.entity.CategoryEntity;
import com.entity.DishEntity;
import com.service.CategoryService;
import java.util.List;
import javax.sql.DataSource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

@Service("categoryService")
public class CategoryServiceImpl extends ServiceImpl<CategoryDao, CategoryEntity> implements CategoryService {
    private final JdbcTemplate db;

    public CategoryServiceImpl(DataSource source) {
        db = new JdbcTemplate(source);
    }

    private record Label(long id, String zh, String ru) {}

    /** Hold the category row through the surrounding dish write so a rename cannot race the snapshots. */
    @Override
    public boolean bindCategory(DishEntity dish, boolean create) {
        Long id = dish.getCategoryId();
        String name = dish.getXiaochileixing();
        if (id == null && name == null) {
            dish.setRussiancategory(null);
            return !create;
        }
        String lookup = id == null ? "BINARY xiaochileixing=BINARY ?" : "id=?";
        List<Label> rows = db.query("SELECT id,xiaochileixing,russianname FROM dish_categories WHERE "
                + lookup + " FOR UPDATE", (rs, row) -> new Label(rs.getLong(1), rs.getString(2), rs.getString(3)),
                id == null ? name : id);
        if (rows.size() != 1) return false;
        Label category = rows.get(0);
        if (name != null && !name.equals(category.zh())) return false;
        dish.setCategoryId(category.id());
        dish.setXiaochileixing(category.zh());
        dish.setRussiancategory(category.ru() == null ? "" : category.ru());
        return true;
    }

    /** Legacy clients still read and search by name. Refresh their display fields in this transaction. */
    @Override
    public boolean renameCategory(CategoryEntity category) {
        Long id = category.getId();
        if (id == null || db.queryForList("SELECT id FROM dish_categories WHERE id=? FOR UPDATE", Long.class, id).isEmpty()) {
            return false;
        }
        db.update("UPDATE dish_categories SET xiaochileixing=?,russianname=COALESCE(?,russianname) WHERE id=?",
                category.getXiaochileixing(), category.getRussianname(), id);
        db.update("UPDATE dishes d JOIN dish_categories c ON d.category_id=c.id "
                + "SET d.xiaochileixing=c.xiaochileixing,d.russiancategory=c.russianname WHERE c.id=?", id);
        return true;
    }
}
