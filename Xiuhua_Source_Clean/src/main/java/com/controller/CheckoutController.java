package com.controller;

import com.entity.dto.CheckoutRequest;
import com.service.CheckoutService;
import com.utils.R;
import javax.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestMethod;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/checkout")
public class CheckoutController {
    @Autowired private CheckoutService checkoutService;

    @RequestMapping(value = "/submit", method = RequestMethod.POST)
    public R submit(@RequestBody CheckoutRequest payload, HttpServletRequest request) {
        Object uid = request.getSession().getAttribute("userId");
        String table = String.valueOf(request.getSession().getAttribute("tableName"));
        if (!(uid instanceof Long) || !"yonghu".equals(table))
            return R.error(403, "请使用顾客账号登录 / Войдите как покупатель");
        try {
            return R.ok().put("data", checkoutService.createCheckout(payload, (Long) uid));
        } catch (IllegalArgumentException e) {
            return R.error(400, e.getMessage());
        }
    }
}
