package com.service.impl;

import com.baomidou.mybatisplus.service.impl.ServiceImpl;
import com.dao.CustomerDao;
import com.entity.CustomerEntity;
import com.service.CustomerService;
import org.springframework.stereotype.Service;
@Service("customerService")
public class CustomerServiceImpl extends ServiceImpl<CustomerDao, CustomerEntity> implements CustomerService {
}
