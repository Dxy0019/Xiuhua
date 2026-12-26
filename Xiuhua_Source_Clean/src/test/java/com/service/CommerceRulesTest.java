package com.service;

import java.math.BigDecimal;
import org.junit.Test;
import static org.junit.Assert.assertEquals;

public class CommerceRulesTest {
    @Test public void thresholdsAreInclusive() {
        int i=0;
        for (String amount : new String[]{"5000","30000","60000","90000"}) {
            BigDecimal threshold=new BigDecimal(amount);
            assertEquals(i,CommerceService.level(threshold.subtract(new BigDecimal("0.01"))));
            assertEquals(++i,CommerceService.level(threshold));
        }
    }

    @Test public void roundingIsPerOrder() {
        assertEquals(144,CommerceService.award(new BigDecimal("1440.30"),10));
        assertEquals(216,CommerceService.award(new BigDecimal("1440.30"),15));
        assertEquals(288,CommerceService.award(new BigDecimal("1440.30"),20));
        assertEquals(0,CommerceService.award(new BigDecimal("9.99"),10));
    }
}
