package com.interceptor;

import com.annotation.IgnoreAuth;
import com.entity.TokenEntity;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.service.AccountAccessService;
import com.service.TokenService;
import com.utils.R;
import com.utils.TestPhoneOtp;
import java.io.IOException;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Set;
import java.util.logging.Logger;
import javax.servlet.http.HttpServletRequest;
import javax.servlet.http.HttpServletResponse;
import javax.servlet.http.HttpSession;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.method.HandlerMethod;
import org.springframework.web.servlet.HandlerInterceptor;
import org.springframework.web.servlet.HandlerMapping;

/** Authorize Spring's resolved endpoint, never a user-provided resource name. */
public class AuthorizationInterceptor implements HandlerInterceptor {
    public static final String LOGIN_TOKEN_KEY = "Token";
    private static final Logger LOG = Logger.getLogger(AuthorizationInterceptor.class.getName());
    private static final ObjectMapper JSON = new ObjectMapper();
    private static final Set<String> CUSTOMER = new HashSet<>(Arrays.asList(
        "/yonghu/session","/yonghu/logout","/yonghu/changePassword","/yonghu/update","/yonghu/info/{id}","/yonghu/detail/{id}",
        "/menu/detail/{id}","/xiaochixinxi/detail/{id}","/xiaochixinxi/info/{id}","/storeup/list","/storeup/dishes","/file/upload","/file/avatar/{name}",
        "/address/page","/address/list","/address/info/{id}","/address/detail/{id}","/address/default",
        "/address/add","/address/save","/address/update","/address/delete",
        "/orders/page","/orders/list","/orders/info/{id}","/orders/detail/{id}","/orders/cancel",
        "/cart/page","/cart/list","/cart/lists","/cart/query","/cart/info/{id}","/cart/detail/{id}",
        "/cart/save","/cart/add","/cart/update","/cart/delete",
        "/checkout/quote","/checkout/submit","/loyalty/summary","/payments/yookassa/create","/payments/yookassa/status",
        "/legal/preferences"
    ));
    @Autowired private TokenService tokenService;
    @Autowired private AccountAccessService access;

    private boolean reject(HttpServletResponse response,int status) throws IOException {
        response.setStatus(status);
        response.setContentType("application/json;charset=UTF-8");
        JSON.writeValue(response.getWriter(),R.error(status,status==401 ? "请先登录 / Войдите" : "无权限 / Доступ запрещён"));
        return false;
    }

    private boolean sameOrigin(HttpServletRequest request) {
        String origin=request.getHeader("Origin");
        if(origin==null) return true;
        String expected=System.getenv("XIUHUA_PUBLIC_ORIGIN");
        if(expected==null || expected.trim().isEmpty()) expected=request.getScheme()+"://"+request.getHeader("Host");
        return origin.equalsIgnoreCase(expected);
    }

    @Override public boolean preHandle(HttpServletRequest request,HttpServletResponse response,Object handler) throws IOException {
        if(!(handler instanceof HandlerMethod)) return true;
        response.setHeader("X-Request-Id",java.util.UUID.randomUUID().toString());
        request.setAttribute("xiuhua.started",System.nanoTime());
        response.setHeader("X-Content-Type-Options","nosniff");
        if(!sameOrigin(request)) return reject(response,403);
        HandlerMethod endpoint=(HandlerMethod)handler;
        String path=String.valueOf(request.getAttribute(HandlerMapping.BEST_MATCHING_PATTERN_ATTRIBUTE));
        if(!path.startsWith("/")) path="/"+path;
        if(path.startsWith("/payments/yookassa/") && (!"true".equalsIgnoreCase(System.getenv("XIUHUA_YOOKASSA_TEST_ONLY"))
                || TestPhoneOtp.production() || !TestPhoneOtp.localHost(request.getServerName()))) return reject(response,403);
        response.setHeader("Cache-Control","private, no-store");
        if(endpoint.getMethodAnnotation(IgnoreAuth.class)!=null) return true;
        String raw=request.getHeader(LOGIN_TOKEN_KEY);
        TokenEntity token=raw==null || raw.isEmpty() || raw.length()>200 ? null : tokenService.getTokenEntity(raw);
        if(token==null || !raw.equals(token.getToken()) ||
            (("yonghu".equals(token.getTablename()) && token.getUsername()!=null
                    && token.getUsername().startsWith(TestPhoneOtp.ACCOUNT_PREFIX) || raw.startsWith(TestPhoneOtp.TOKEN_PREFIX))
                && (!TestPhoneOtp.enabled() || !TestPhoneOtp.localHost(request.getServerName())))
            || !access.active(token)) return reject(response,401);

        boolean admin="users".equals(token.getTablename()) && "管理员".equals(token.getRole());
        boolean customer="yonghu".equals(token.getTablename());
        boolean cart=path.startsWith("/cart/");
        boolean customerOnly=cart || path.startsWith("/checkout/") || path.startsWith("/loyalty/") || path.startsWith("/legal/")
            || path.startsWith("/payments/yookassa/") || path.equals("/yonghu/session")
            || path.equals("/storeup/dishes") || path.equals("/storeup/list") || path.equals("/file/avatar/{name}") || path.equals("/yonghu/logout") || path.equals("/yonghu/changePassword");
        if(!(admin && !customerOnly || customer && CUSTOMER.contains(path))) return reject(response,403);

        // Controllers consume the verified principal on this request. Legacy JSPs still read the session.
        request.setAttribute("userId",token.getUserid());
        request.setAttribute("tableName",token.getTablename());
        request.setAttribute("role",token.getRole());
        request.setAttribute("username",token.getUsername());
        HttpSession session=request.getSession();
        session.setAttribute("userId",token.getUserid());
        session.setAttribute("tableName",token.getTablename());
        session.setAttribute("role",token.getRole());
        session.setAttribute("username",token.getUsername());
        if(admin && "POST".equals(request.getMethod()))
            LOG.info("admin request id="+response.getHeader("X-Request-Id")+" action="+endpoint.getMethod().getDeclaringClass().getSimpleName()+"."+endpoint.getMethod().getName());
        return true;
    }

    @Override public void afterCompletion(HttpServletRequest request,HttpServletResponse response,
                                           Object handler,Exception failure) {
        Object start=request.getAttribute("xiuhua.started");
        if (!(start instanceof Long) || !(handler instanceof HandlerMethod)) return;
        long ms=(System.nanoTime()-(Long)start)/1000000L;
        if (ms<1000 && failure==null && response.getStatus()<500) return;
        HandlerMethod endpoint=(HandlerMethod)handler;
        LOG.warning("request id="+response.getHeader("X-Request-Id")+" endpoint="+endpoint.getBeanType().getSimpleName()
            +"."+endpoint.getMethod().getName()+" status="+response.getStatus()+" durationMs="+ms);
    }
}
