package com.service.impl;

import com.baomidou.mybatisplus.service.impl.ServiceImpl;
import com.dao.RestaurantDao;
import com.entity.RestaurantEntity;
import com.service.RestaurantService;
import org.springframework.stereotype.Service;
@Service("restaurantService")
public class RestaurantServiceImpl extends ServiceImpl<RestaurantDao, RestaurantEntity> implements RestaurantService {
}
