package com.service;

import com.service.order.OrderRules;
import java.util.List;
import org.junit.Test;
import static org.junit.Assert.*;

public class OrderRulesTest {
    private static OrderRules pending(String mode, String paid, boolean attempt) {
        return OrderRules.of("未支付","delivery",mode,paid,attempt);
    }
    @Test public void initialPaymentMatrix() {
        assertEquals(List.of("accept","cancel"),pending("offline","unpaid",false).actions(true));
        assertEquals(List.of("cancel"),pending("prepaid","unpaid",false).actions(true));
        assertTrue(pending("prepaid","unpaid",true).actions(true).isEmpty());
        assertTrue(pending("legacy","paid",true).actions(true).isEmpty());
        assertTrue(pending("prepaid","partially_refunded",true).actions(true).isEmpty());
        assertEquals(List.of("accept"),pending("prepaid","paid",true).actions(true));
        assertEquals(List.of("cancel"),pending("prepaid","refunded",true).actions(false));
        assertNull(pending("offline","unpaid",false).next("accept", false));
    }
    @Test public void fulfillmentMatrix() {
        for (String mode : List.of("pickup","delivery")) {
            for (OrderRules.Phase state : OrderRules.Phase.values()) {
                OrderRules rules=OrderRules.of(state.stored,mode,"offline","unpaid",false);
                assertEquals(state==OrderRules.Phase.PENDING,rules.canCancel(false));
                for (String action : List.of("accept","prepare","dispatch","complete","cancel","bad")) {
                    for (boolean staff : List.of(true,false))
                        assertEquals(rules.actions(staff).contains(action),rules.next(action,staff)!=null);
                }
                if (state==OrderRules.Phase.PREPARING)
                    assertEquals(List.of(mode.equals("pickup")?"complete":"dispatch","cancel"),rules.actions(true));
                if (state==OrderRules.Phase.COMPLETED || state==OrderRules.Phase.CANCELLED)
                    assertTrue(rules.actions(true).isEmpty());
            }
        }
        assertTrue(OrderRules.of("未支付",null,"offline","unpaid",false).actions(true).isEmpty());
    }
}
