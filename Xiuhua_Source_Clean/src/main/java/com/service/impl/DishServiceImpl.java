package com.service.impl;

import com.baomidou.mybatisplus.service.impl.ServiceImpl;
import com.dao.DishDao;
import com.entity.DishEntity;
import com.service.DishService;
import org.springframework.stereotype.Service;
@Service("dishService")
public class DishServiceImpl extends ServiceImpl<DishDao, DishEntity> implements DishService {
}
