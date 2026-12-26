package com.service.impl;

import com.baomidou.mybatisplus.service.impl.ServiceImpl;
import com.dao.ReservationDao;
import com.entity.ReservationEntity;
import com.service.ReservationService;
import org.springframework.stereotype.Service;
@Service("reservationService")
public class ReservationServiceImpl extends ServiceImpl<ReservationDao, ReservationEntity> implements ReservationService {
}
