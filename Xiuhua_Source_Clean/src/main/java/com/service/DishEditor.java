package com.service;

import com.entity.DishEntity;
import com.utils.R;
import java.math.BigDecimal;
import java.util.Arrays;
import org.apache.commons.lang3.StringUtils;
import org.springframework.stereotype.Service;

/** All dish edits run inside the service transaction and use the database-generated ID. */
@Service
public class DishEditor {
    private final DishService dishes;
    private final CategoryService categories;

    public DishEditor(DishService dishes, CategoryService categories) {
        this.dishes = dishes;
        this.categories = categories;
    }

    private String validateDish(DishEntity dish, boolean create) {
        if (dish == null) return "缺少菜品信息 / Укажите блюдо";
        if (create && (StringUtils.isBlank(dish.getXinxibianhao()) || StringUtils.isBlank(dish.getXiaochimingcheng()) || dish.getPrice() == null))
            return "请填写编号、名称和价格 / Укажите код, название и цену";
        if ((dish.getXinxibianhao() != null && (StringUtils.isBlank(dish.getXinxibianhao()) || dish.getXinxibianhao().length() > 200))
                || (dish.getXiaochimingcheng() != null && (StringUtils.isBlank(dish.getXiaochimingcheng()) || dish.getXiaochimingcheng().length() > 200))
                || (dish.getXiaochileixing() != null && dish.getXiaochileixing().length() > 200)
                || (dish.getRussianname() != null && dish.getRussianname().length() > 250)
                || (dish.getRussiancategory() != null && dish.getRussiancategory().length() > 200)
                || (dish.getPortiontext() != null && dish.getPortiontext().length() > 120))
            return "菜品信息无效或过长 / Проверьте данные блюда";
        BigDecimal price = dish.getPrice();
        if (price != null && (price.signum() < 0 || price.compareTo(BigDecimal.valueOf(10000000)) > 0
                || price.stripTrailingZeros().scale() > 2))
            return "价格无效，最多两位小数 / Укажите цену с точностью до копейки";
        // The image pointer is owned by DishMediaService. An editor opened before
        // another upload must not restore a stale image during a price change.
        dish.setMeishitupian(null);
        if (!categories.bindCategory(dish, create))
            return "请选择有效的菜品分类 / Выберите существующую категорию";
        return null;
    }

    public R create(DishEntity dish) {
        String error = validateDish(dish, true);
        if (error != null) return R.error(400, error);
        dish.setId(null);
        if (!dishes.insert(dish)) return R.error(500, "菜品保存失败 / Ошибка сохранения");
        return R.ok().put("id", String.valueOf(dish.getId()));
    }

    public R update(DishEntity dish) {
        String error = validateDish(dish, false);
        if (error != null) return R.error(400, error);
        if (dish.getId() == null) return R.error(400, "缺少菜品编号 / Укажите идентификатор");
        if (!dishes.updateById(dish)) return R.error(404, "菜品不存在 / Блюдо не найдено");
        return R.ok();
    }

    public R remove(Long[] ids) {
        if (ids == null || ids.length == 0 || ids.length > 200 || Arrays.asList(ids).contains(null))
            return R.error(400, "无效的菜品列表 / Некорректный список");
        return dishes.deleteBatchIds(Arrays.asList(ids)) ? R.ok() : R.error(404, "菜品不存在 / Блюдо не найдено");
    }
}
