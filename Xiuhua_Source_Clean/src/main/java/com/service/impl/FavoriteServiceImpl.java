package com.service.impl;

import com.baomidou.mybatisplus.service.impl.ServiceImpl;
import com.dao.FavoriteDao;
import com.entity.FavoriteEntity;
import com.service.FavoriteService;
import org.springframework.stereotype.Service;
@Service("favoriteService")
public class FavoriteServiceImpl extends ServiceImpl<FavoriteDao, FavoriteEntity> implements FavoriteService {
}
