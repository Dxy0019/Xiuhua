package com.service;

import com.baomidou.mybatisplus.mapper.Wrapper;
import com.baomidou.mybatisplus.service.IService;
import com.utils.PageUtils;
import com.utils.Query;
import java.util.Map;

/** Paginate the mapped entity directly. Filter and ownership constraints are supplied by the caller. */
public interface PagedService<T> extends IService<T> {
    default PageUtils queryPage(Map<String, Object> params, Wrapper<T> filter) {
        return new PageUtils(selectPage(Query.<T>page(params), filter));
    }
}
