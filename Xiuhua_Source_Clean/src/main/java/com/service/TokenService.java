package com.service;

import com.baomidou.mybatisplus.service.IService;
import com.entity.TokenEntity;

public interface TokenService extends IService<TokenEntity> {
    String generateToken(Long userid, String username, String tableName, String role);
    TokenEntity getTokenEntity(String token);
}
