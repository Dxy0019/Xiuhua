package com.controller;

import com.annotation.IgnoreAuth;
import com.service.LegalService.Terms;
import com.utils.R;
import com.utils.TestPhoneOtp;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;
import javax.servlet.http.HttpServletRequest;
import javax.servlet.http.HttpServletResponse;
import java.util.Map;

@RestController
@RequestMapping("/phone-test")
public class PhoneOtpTestController {
    @Autowired private com.service.TestPhoneSessionService sessions;
    private boolean permitted(HttpServletRequest request, HttpServletResponse response) {
        response.setHeader("Cache-Control", "no-store");
        return TestPhoneOtp.enabled() && TestPhoneOtp.localHost(request.getServerName());
    }
    @IgnoreAuth
    @RequestMapping(value="/send", method=RequestMethod.POST)
    public R send(@RequestBody Map<String,String> input, HttpServletRequest request, HttpServletResponse response) {
        if (!permitted(request,response)) return R.error(403,"OTP TEST disabled");
        try {
            new Terms(input.get("termsVersion"), input.get("legalLanguage"));
            TestPhoneOtp.Issued issued = sessions.issue(TestPhoneOtp.normalize(input.get("phone")));
            return R.ok().put("challengeId",issued.id).put("testCode",issued.code).put("expiresIn",300).put("resendAfter",60);
        } catch (IllegalArgumentException ex) { return R.error(400,ex.getMessage()); }
          catch (IllegalStateException ex) { return R.error(429,ex.getMessage()); }
    }
    @IgnoreAuth
    @RequestMapping(value="/verify", method=RequestMethod.POST)
    public synchronized R verify(@RequestBody Map<String,String> input, HttpServletRequest request, HttpServletResponse response) {
        if (!permitted(request,response)) return R.error(403,"OTP TEST disabled");
        String phone;
        Terms terms;
        try {
            terms = new Terms(input.get("termsVersion"), input.get("legalLanguage"));
            phone = TestPhoneOtp.normalize(input.get("phone"));
        } catch (IllegalArgumentException ex) { return R.error(400,ex.getMessage()); }
        return sessions.verify(phone,input.get("challengeId"),input.get("code"),terms);
    }
}
