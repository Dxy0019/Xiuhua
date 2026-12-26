package com.utils;

import com.baomidou.mybatisplus.plugins.Page;
import java.util.List;

/** Stable JSON response for JDBC and MyBatis pages. */
public record PageUtils(List<?> list, long total, int pageSize, int currPage, long totalPage) {
    public PageUtils(List<?> list, long total, int size, int page) {
        this(list, total, size, page, total / size + (total % size == 0 ? 0 : 1));
    }

    public PageUtils(Page<?> page) {
        this(page.getRecords(), page.getTotal(), page.getSize(), page.getCurrent(), page.getPages());
    }
}
