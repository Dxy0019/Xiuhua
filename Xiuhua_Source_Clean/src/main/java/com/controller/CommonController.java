package com.controller;

import com.annotation.IgnoreAuth;
import com.service.CommonService;
import com.utils.R;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class CommonController {
    private final CommonService common;
    public CommonController(CommonService common) { this.common = common; }

    /** Compatibility endpoint for the public category name list. */
    @IgnoreAuth
    @GetMapping("/option/xiaochileixing/xiaochileixing")
    public R categories() {
        return R.ok().put("data", common.categories());
    }
}
