package com.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import java.math.BigDecimal;
import java.io.IOException;
import org.junit.Test;
import static org.junit.Assert.*;

public class YooKassaVerificationTest {
    private ObjectNode payment() {
        ObjectNode o = new ObjectMapper().createObjectNode();
        o.put("test",true).put("paid",true).put("status","succeeded").put("id","qa-payment");
        o.putObject("recipient").put("account_id","qa-shop");
        o.putObject("metadata").put("xiuhua_order","qa-order");
        o.putObject("amount").put("currency","RUB").put("value","580.25");
        return o;
    }

    private String verify(ObjectNode node) throws IOException {
        return YooKassaTestController.verifyReply(node,"qa-payment","qa-order",new BigDecimal("580.25"),"qa-shop");
    }

    @Test public void acceptsConsistentSandboxReply() throws Exception {
        assertEquals("succeeded",verify(payment()));
        assertEquals("pending",verify(payment().put("paid",false).put("status","pending")));
    }

    @Test public void refusesUnverifiedPayment() {
        assertThrows(IOException.class,()->verify(payment().put("test",false)));
        assertThrows(IOException.class,()->verify(payment().put("paid",false)));
        assertThrows(IOException.class,()->verify(payment().put("id","other")));
        assertThrows(IOException.class,()->verify(payment().put("status","unknown")));
        for (String field:new String[]{"recipient","metadata","amount"}) {
            ObjectNode node=payment();
            node.remove(field);
            assertThrows(IOException.class,()->verify(node));
        }
    }

    @Test public void refusesWrongAmountCurrencyOrShop() {
        ObjectNode wrongAmount=payment(), wrongCurrency=payment(), wrongShop=payment();
        ((ObjectNode)wrongAmount.get("amount")).put("value","580.24");
        ((ObjectNode)wrongCurrency.get("amount")).put("currency","USD");
        ((ObjectNode)wrongShop.get("recipient")).put("account_id","other");
        assertThrows(IOException.class,()->verify(wrongAmount));
        assertThrows(IOException.class,()->verify(wrongCurrency));
        assertThrows(IOException.class,()->verify(wrongShop));
    }
}
