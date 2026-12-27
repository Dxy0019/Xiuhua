package com.controller;

import com.service.LegalService;
import com.utils.R;
import java.util.Map;
import javax.servlet.http.HttpServletRequest;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/legal")
public class LegalController {
    private final LegalService legal;

    public LegalController(LegalService legal) {
        this.legal = legal;
    }

    @GetMapping("/preferences")
    public R preferences(HttpServletRequest request) {
        return R.ok().put("data", legal.findPreferences((Long) request.getAttribute("userId")));
    }

    @PostMapping("/preferences")
    public R update(@RequestBody Map<String,Object> input, HttpServletRequest request) {
        try {
            return R.ok().put("data", legal.updatePreference((Long) request.getAttribute("userId"),
                    LegalService.Preference.parse(input)));
        } catch (IllegalArgumentException ex) {
            return R.error(400, ex.getMessage());
        }
    }
}
