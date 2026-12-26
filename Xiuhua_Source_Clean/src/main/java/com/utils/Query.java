package com.utils;

import com.baomidou.mybatisplus.plugins.Page;
import java.util.Map;

/** UI clients request up to 100 rows per page. Never let invalid sizes disable pagination. */
public final class Query {
    private Query() {}

    private static int bounded(Object raw, int fallback, int maximum) {
        if (raw == null) return fallback;
        try {
            int value = Integer.parseInt(raw.toString());
            return value < 1 ? fallback : Math.min(value, maximum);
        } catch (NumberFormatException ignored) {
            return fallback;
        }
    }

    public static <T> Page<T> page(Map<String, Object> params) {
        Page<T> page = new Page<>(bounded(params.get("page"), 1, 10000), bounded(params.get("limit"), 10, 100));
        // Current screens use MPUtil.sort. Older clients may send sidx in place of sort.
        String field = String.valueOf(params.getOrDefault("sidx", ""));
        String direction = String.valueOf(params.getOrDefault("order", ""));
        if (!params.containsKey("sort") && field.matches("[A-Za-z][A-Za-z0-9_]{0,63}")
                && ("asc".equalsIgnoreCase(direction) || "desc".equalsIgnoreCase(direction))) {
            page.setOrderByField(SQLFilter.sqlInject(field));
            page.setAsc("asc".equalsIgnoreCase(direction));
        }
        return page;
    }
}
