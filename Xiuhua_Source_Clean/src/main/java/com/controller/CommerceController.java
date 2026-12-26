package com.controller;

import com.entity.dto.CheckoutRequest;
import com.service.CommerceService;
import com.utils.R;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;

import javax.servlet.http.HttpServletRequest;
import java.util.Map;

@RestController
public class CommerceController {
    @Autowired private CommerceService service;

    @GetMapping("/loyalty/summary")
    public R summary(HttpServletRequest request) {
        return R.ok().put("data",service.findSummary((Long)request.getAttribute("userId")));
    }

    @PostMapping("/checkout/quote")
    public R quote(@RequestBody CheckoutRequest input,HttpServletRequest request) {
        try {
            return R.ok().put("data",service.findQuote(input,(Long)request.getAttribute("userId")));
        } catch (com.service.impl.OrderConflict ex) {
            return R.error(409,ex.getMessage());
        } catch (IllegalArgumentException ex) {
            return R.error(400,ex.getMessage()!=null?ex.getMessage():"请核对菜品、配送范围和起送金额 / Проверьте блюда, зону и минимальную сумму");
        }
    }

    // QA operators can replay existing confirmations. There is no client-supplied payment status or amount.
    @PostMapping("/commerce/reconcile")
    public R reconcile(@RequestBody Map<String,String> input,HttpServletRequest request) {
        if (!"qa".equals(System.getenv("XIUHUA_ENV")) || !"users".equals(request.getAttribute("tableName")))
            return R.error(403,"Disabled");
        String prefix=input.get("prefix");
        if (prefix==null || !prefix.matches("XH[A-F0-9]{32}")) return R.error(400,"Invalid order");
        try {
            service.reconcileTrial(prefix);
            return R.ok();
        } catch (IllegalStateException | org.springframework.dao.DataAccessException ex) {
            return R.error(409,"Reconciliation required");
        }
    }
}
