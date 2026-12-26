package com.utils;

import cn.hutool.core.bean.BeanUtil;
import com.baomidou.mybatisplus.mapper.Wrapper;
import java.util.Collections;
import java.util.Map;
import org.apache.commons.lang3.StringUtils;

/** Shared query conventions for the paged management screens. */
public final class MPUtil {
    private MPUtil() {}

    public static <T> Wrapper<T> allLike(Wrapper<T> query, Object bean) {
        BeanUtil.beanToMap(bean, true, true).forEach((key, value) -> query.like(key, value.toString()));
        return query;
    }

    public static <T> Wrapper<T> likeOrEq(Wrapper<T> query, Object bean) {
        BeanUtil.beanToMap(bean, true, true).forEach((key, value) -> {
            if (value instanceof String text && text.contains("%")) query.like(key, text.replace("%", ""));
            else query.eq(key, value);
        });
        return query;
    }

    public static <T> Wrapper<T> between(Wrapper<T> query, Map<String,Object> params) {
        params.forEach((key, value) -> {
            if (!key.matches("[A-Za-z][A-Za-z0-9_]{0,62}_(start|end)") ||
                    value == null || StringUtils.isBlank(value.toString())) return;
            String name = key.substring(0, key.lastIndexOf('_'));
            if (key.endsWith("_start")) query.ge(name, value);
            else query.le(name, value);
        });
        return query;
    }

    public static <T> Wrapper<T> sort(Wrapper<T> query, Map<String,Object> params) {
        String sort = String.valueOf(params.getOrDefault("sort", ""));
        if (sort.matches("[A-Za-z][A-Za-z0-9_]{0,63}")) {
            if ("desc".equalsIgnoreCase(String.valueOf(params.get("order")))) query.orderDesc(Collections.singletonList(sort));
            else query.orderAsc(Collections.singletonList(sort));
        }
        return query;
    }
}
