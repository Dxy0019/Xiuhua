package com.service.impl;

import java.util.Calendar;
import java.util.Date;

import org.springframework.stereotype.Service;

import com.baomidou.mybatisplus.mapper.EntityWrapper;
import com.baomidou.mybatisplus.service.impl.ServiceImpl;
import com.dao.TokenDao;
import com.entity.TokenEntity;
import com.service.TokenService;
import java.security.SecureRandom;
import java.util.Base64;

/**
 * token
 */
@Service("tokenService")
public class TokenServiceImpl extends ServiceImpl<TokenDao, TokenEntity> implements TokenService {

    @Override
    public String generateToken(Long userid,String username, String tableName, String role) {
        TokenEntity tokenEntity = this.selectOne(new EntityWrapper<TokenEntity>().eq("userid", userid).eq("tablename", tableName).eq("role", role));
        byte[] entropy = new byte[32];
        new SecureRandom().nextBytes(entropy);
        String token = Base64.getUrlEncoder().withoutPadding().encodeToString(entropy);
        Calendar cal = Calendar.getInstance();
        cal.setTime(new Date());
        cal.add(Calendar.HOUR_OF_DAY, 1);
        if(tokenEntity!=null) {
            tokenEntity.setToken(token);
            tokenEntity.setUsername(username);
            tokenEntity.setExpiratedtime(cal.getTime());
            if (!this.updateById(tokenEntity)) throw new IllegalStateException("Session rotation failed");
        } else {
            if (!this.insert(new TokenEntity(userid,username, tableName, role, token, cal.getTime())))
                throw new IllegalStateException("Session creation failed");
        }
        return token;
    }

    @Override
    public TokenEntity getTokenEntity(String token) {
        if (token != null && token.startsWith(com.utils.TestPhoneOtp.TOKEN_PREFIX) && !com.utils.TestPhoneOtp.enabled()) return null;
        TokenEntity tokenEntity = this.selectOne(new EntityWrapper<TokenEntity>().eq("token", token));
        if(tokenEntity == null || !token.equals(tokenEntity.getToken()) || tokenEntity.getExpiratedtime() == null || tokenEntity.getExpiratedtime().getTime()<new Date().getTime()) {
            return null;
        }
        return tokenEntity;
    }
}
