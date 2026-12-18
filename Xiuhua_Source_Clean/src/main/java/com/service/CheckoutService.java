package com.service;

import com.entity.dto.CheckoutRequest;
import java.util.Map;

public interface CheckoutService {
    Map<String, Object> createCheckout(CheckoutRequest request, Long userId);
}
