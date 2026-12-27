package com.controller;

import java.util.Arrays;
import java.util.Map;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.apache.commons.lang3.StringUtils;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import com.baomidou.mybatisplus.mapper.EntityWrapper;
import com.annotation.IgnoreAuth;
import com.entity.CategoryEntity;
import com.service.CategoryService;
import com.utils.PageUtils;
import com.utils.R;
import com.utils.MPUtil;

/**
 * 菜品类型
 * 后端接口
 */
@RestController
@RequestMapping({"/xiaochileixing", "/menu-categories"})
public class CategoryController {
    @IgnoreAuth
    @RequestMapping(value = "/labels", method = org.springframework.web.bind.annotation.RequestMethod.GET)
    public R labels() {
        Map<String, String> labels = new java.util.LinkedHashMap<>();
        for (CategoryEntity row : categoryService.selectList(new EntityWrapper<CategoryEntity>())) {
            if (StringUtils.isNotBlank(row.getRussianname())) {
                labels.put(row.getXiaochileixing(), row.getRussianname().trim());
            }
        }
        return R.ok().put("data", labels);
    }

    @ExceptionHandler(DuplicateKeyException.class)
    public R duplicateCategory() {
        return R.error(409, "分类名称已存在 / Категория с таким названием уже существует");
    }

    private boolean invalidRussianName(CategoryEntity category) {
        return category.getRussianname() != null && category.getRussianname().trim().length() > 200;
    }
    @Autowired
    private CategoryService categoryService;

    @RequestMapping({"/page", "/list"})
    public R pageCategories(@RequestParam Map<String, Object> params, CategoryEntity category) {
        EntityWrapper<CategoryEntity> ew = new EntityWrapper<CategoryEntity>();
        PageUtils page = categoryService.queryPage(params, MPUtil.sort(MPUtil.between(MPUtil.likeOrEq(ew, category), params), params));
        return R.ok().put("data", page);
    }

    @RequestMapping({"/info/{id}", "/detail/{id}"})
    public R getCategoryDetails(@PathVariable("id") Long id) {
        CategoryEntity category = categoryService.selectById(id);
        return R.ok().put("data", category);
    }

    private R validate(CategoryEntity category) {
        if (category == null || StringUtils.isBlank(category.getXiaochileixing()) || category.getXiaochileixing().length() > 200) return R.error(400, "分类名称无效 / Укажите категорию");
        if (invalidRussianName(category)) return R.error(400, "俄文名称超过 200 字 / Название слишком длинное");
        category.setXiaochileixing(category.getXiaochileixing().trim());
        if (category.getRussianname() != null) category.setRussianname(category.getRussianname().trim());
        return null;
    }

    @org.springframework.web.bind.annotation.PostMapping({"/save", "/add"})
    public R createCategory(@RequestBody CategoryEntity category) {
        R error = validate(category);
        if (error != null) return error;
        category.setId(null);
        category.setAddtime(null);
        categoryService.insert(category);
        return R.ok().put("id", String.valueOf(category.getId()));
    }

    @org.springframework.web.bind.annotation.PostMapping("/update")
    public R update(@RequestBody CategoryEntity category) {
        R error = validate(category);
        if (error != null) return error;
        if (!categoryService.renameCategory(category)) {
            return R.error(404, "分类不存在 / Категория не найдена");
        }
        return R.ok();
    }

    /**
     * 删除
     */
    @org.springframework.web.bind.annotation.PostMapping("/delete")
    public R delete(@RequestBody Long[] ids){
        if (ids == null || ids.length == 0 || ids.length > 200 || Arrays.asList(ids).contains(null)) return R.error(400, "无效的分类列表 / Некорректный список");
        try {
            return categoryService.deleteBatchIds(Arrays.asList(ids))
                    ? R.ok() : R.error(404, "分类不存在 / Категория не найдена");
        } catch (DataIntegrityViolationException inUse) {
            return R.error(409, "请先将该分类下的菜品移至其他分类 / Сначала перенесите блюда в другую категорию");
        }
    }

}
