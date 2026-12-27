package com.service;

import com.entity.CategoryEntity;
import com.entity.DishEntity;

public interface CategoryService extends PagedService<CategoryEntity> {
    boolean bindCategory(DishEntity dish, boolean create);
    boolean renameCategory(CategoryEntity category);
}
