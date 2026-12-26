package com.service.impl;

import java.util.List;
import com.dao.CommonDao;
import com.service.CommonService;
import org.springframework.stereotype.Service;

@Service
public class CommonServiceImpl implements CommonService {
    private final CommonDao commonDao;
    public CommonServiceImpl(CommonDao commonDao) { this.commonDao = commonDao; }

    @Override public List<String> categories() { return commonDao.categories(); }
}
