package com.service;

import com.entity.dto.CheckoutRequest;
import com.entity.dto.CheckoutRequest.Line;
import java.util.List;
import java.util.stream.LongStream;
import org.junit.Test;
import static org.junit.Assert.*;

public class CheckoutQuoteTest {
    private static Line line(long id,int count,long cart) {
        Line line=new Line();
        line.setTablename("xiaochixinxi");
        line.setGoodid(id);
        line.setCartId(cart);
        line.setBuynumber(count);
        return line;
    }

    private static List<Line> validate(Line... lines) {
        CheckoutRequest request=new CheckoutRequest();
        request.setMode("pickup");
        request.setItems(java.util.Arrays.asList(lines));
        return CheckoutQuote.validatedItems(request);
    }

    @Test public void stableLockOrderAndLimits() {
        Line a=line(2,1,1), b=line(1,99,2);
        assertEquals(List.of(b,a),validate(a,b));
        Line[] many=LongStream.rangeClosed(1,31).mapToObj(i->line(i,1,i)).toArray(Line[]::new);
        assertEquals(30,validate(java.util.Arrays.copyOf(many,30)).size());
        assertThrows(IllegalArgumentException.class,()->validate(many));
    }

    @Test public void rejectsInvalidOrRepeatedLinesBeforeQuery() {
        assertThrows(IllegalArgumentException.class,()->CheckoutQuote.validatedItems(null));
        assertThrows(IllegalArgumentException.class,()->validate());
        assertThrows(IllegalArgumentException.class,()->validate((Line)null));
        Line first=line(1,1,1);
        for (Line other:List.of(line(1,1,2),line(2,1,1),line(-1,1,2),line(2,1,0),
                line(2,0,2),line(2,100,2),new Line())) {
            assertThrows(IllegalArgumentException.class,()->validate(first,other));
        }
    }
}
