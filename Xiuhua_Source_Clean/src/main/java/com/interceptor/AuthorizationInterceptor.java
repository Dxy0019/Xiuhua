package com.interceptor;

import java.io.IOException;
import java.io.PrintWriter;
import java.util.HashMap;
import java.util.Map;
import com.alibaba.fastjson.JSONObject;
import javax.servlet.http.HttpServletRequest;
import javax.servlet.http.HttpServletResponse;

import org.apache.commons.lang3.StringUtils;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;
import org.springframework.web.method.HandlerMethod;
import org.springframework.web.servlet.HandlerInterceptor;

import com.annotation.IgnoreAuth;
import com.entity.EIException;
import com.entity.TokenEntity;
import com.service.TokenService;
import com.utils.R;

/**
 * 权限(Token)验证
 */
@Component
public class AuthorizationInterceptor implements HandlerInterceptor {

    public static final String LOGIN_TOKEN_KEY = "Token";

    @Autowired
    private TokenService tokenService;
    
	@Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) throws Exception {

        //支持跨域请求
		response.setHeader("Access-Control-Allow-Methods", "POST, GET, OPTIONS, DELETE");
        response.setHeader("Access-Control-Max-Age", "3600");
        response.setHeader("Access-Control-Allow-Credentials", "true");
        response.setHeader("Access-Control-Allow-Headers", "x-requested-with,request-source,Token, Origin,imgType, Content-Type, cache-control,postman-token,Cookie, Accept,authorization");
        response.setHeader("Access-Control-Allow-Origin", request.getHeader("Origin"));

        IgnoreAuth annotation;
        if (handler instanceof HandlerMethod) {
            annotation = ((HandlerMethod) handler).getMethodAnnotation(IgnoreAuth.class);
        } else {
            return true;
        }

        //从header中获取token
        String token = request.getHeader(LOGIN_TOKEN_KEY);
        
        /**
         * 不需要验证权限的方法直接放过
         */
        if(annotation!=null) {
        	return true;
        }
        
        TokenEntity tokenEntity = null;
        if(StringUtils.isNotBlank(token)) {
        	tokenEntity = tokenService.getTokenEntity(token);
        }
        
        if (tokenEntity != null && token.startsWith(com.utils.TestPhoneOtp.TOKEN_PREFIX)
                && !com.utils.TestPhoneOtp.localHost(request.getServerName())) tokenEntity = null;
        if(tokenEntity != null) {
            String path = request.getServletPath();
            // Customer tokens cannot invoke administrative account or user-management APIs.
            boolean menuWrite = (path.startsWith("/xiaochixinxi/") || path.startsWith("/menu/")
                    || path.startsWith("/xiaochileixing/") || path.startsWith("/menu-categories/"))
                    && (path.endsWith("/save") || path.endsWith("/add") || path.endsWith("/update") || path.endsWith("/delete"));
            boolean adminOnly = menuWrite || path.startsWith("/users/")
                    || path.equals("/yonghu/page") || path.equals("/yonghu/list")
                    || path.equals("/yonghu/lists") || path.equals("/yonghu/query")
                    || path.equals("/yonghu/save") || path.equals("/yonghu/add")
                    || path.equals("/yonghu/delete");
            boolean customerOnly = path.startsWith("/cart/") || path.startsWith("/checkout/")
                    || path.equals("/orders/save") || path.equals("/orders/add");
            if ((adminOnly && !"users".equals(tokenEntity.getTablename()))
                    || (customerOnly && !"yonghu".equals(tokenEntity.getTablename()))) {
                response.setStatus(HttpServletResponse.SC_FORBIDDEN);
                response.setCharacterEncoding("UTF-8");
                response.setContentType("application/json; charset=utf-8");
                response.getWriter().print(JSONObject.toJSONString(R.error(403, "无权限 / Доступ запрещён")));
                return false;
            }
        	request.getSession().setAttribute("userId", tokenEntity.getUserid());
        	request.getSession().setAttribute("role", tokenEntity.getRole());
        	request.getSession().setAttribute("tableName", tokenEntity.getTablename());
        	request.getSession().setAttribute("username", tokenEntity.getUsername());
        	return true;
        }
        
		PrintWriter writer = null;
		response.setCharacterEncoding("UTF-8");
		response.setContentType("application/json; charset=utf-8");
		try {
		    writer = response.getWriter();
		    writer.print(JSONObject.toJSONString(R.error(401, "请先登录")));
		} finally {
		    if(writer != null){
		        writer.close();
		    }
		}
//				throw new EIException("请先登录", 401);
		return false;
    }
}
