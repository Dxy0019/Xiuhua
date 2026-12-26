package com.service.impl;

import com.baomidou.mybatisplus.service.impl.ServiceImpl;
import com.dao.OrdersDao;
import com.entity.OrdersEntity;
import com.service.OrdersService;
import org.springframework.stereotype.Service;
@Service("ordersService")
public class OrdersServiceImpl extends ServiceImpl<OrdersDao, OrdersEntity> implements OrdersService {
}
