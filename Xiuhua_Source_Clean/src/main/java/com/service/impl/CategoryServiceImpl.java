package com.service.impl;

import com.baomidou.mybatisplus.service.impl.ServiceImpl;
import com.dao.CategoryDao;
import com.entity.CategoryEntity;
import com.service.CategoryService;
import org.springframework.stereotype.Service;
@Service("categoryService")
public class CategoryServiceImpl extends ServiceImpl<CategoryDao, CategoryEntity> implements CategoryService {
}
