package com.utils;

import com.baomidou.mybatisplus.plugins.Page;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.List;
import java.util.Map;
import org.junit.Test;
import static org.junit.Assert.*;

public class QueryTest {
    @Test public void invalidSizesCannotDisablePaging() {
        for (String value : List.of("0", "-1", "", "foo", "100000000000000000000000")) {
            Page<?> page = Query.page(Map.of("page", value, "limit", value));
            assertEquals(1, page.getCurrent());
            assertEquals(10, page.getSize());
        }
        Page<?> page = Query.page(Map.of("page", "99999999", "limit", 3000));
        assertEquals(10000, page.getCurrent());
        assertEquals(100, page.getSize());
    }

    @Test public void pageContractMatchesForBothDataSources() {
        Page<String> source = new Page<>(2, 10);
        source.setTotal(11);
        source.setRecords(List.of("row"));
        var json = new ObjectMapper();
        var wrapper = new PageUtils(source);
        var jdbc = new PageUtils(List.of("row"), 11, 10, 2);
        assertEquals(2L, jdbc.totalPage());
        assertEquals(0L, new PageUtils(List.of(), 0, 10, 1).totalPage());
        assertEquals(json.valueToTree(jdbc).toString(), json.valueToTree(wrapper).toString());
        assertEquals(5, json.valueToTree(wrapper).size());
    }
}
