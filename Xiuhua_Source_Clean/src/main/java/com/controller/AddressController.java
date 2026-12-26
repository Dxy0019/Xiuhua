package com.controller;

import com.baomidou.mybatisplus.mapper.EntityWrapper;
import com.entity.AddressEntity;
import com.service.AddressService;
import com.utils.MPUtil;
import com.utils.PageUtils;
import com.utils.R;
import java.util.Arrays;
import java.util.Map;
import javax.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
/** Address book. Every customer operation is restricted to the authenticated user. */
@RestController
@RequestMapping("/address")
public class AddressController {
    @Autowired private AddressService addressService;
    @Autowired private com.service.AddressBookService book;
    private Long uid(HttpServletRequest request) {
        Object id = request.getAttribute("userId");
        return id instanceof Long ? (Long) id : null;
    }
    private boolean admin(HttpServletRequest request) {
        return "users".equals(request.getAttribute("tableName"));
    }
    private boolean owns(AddressEntity address, HttpServletRequest request) {
        return address != null && (admin(request) || (uid(request) != null && uid(request).equals(address.getUserid())));
    }
    private String text(String s, int max, String label) {
        String value = s == null ? "" : s.trim();
        if (value.isEmpty() || value.length() > max || value.contains("\n") || value.contains("\r"))
            throw new IllegalArgumentException(label);
        return value;
    }
    private void validate(AddressEntity address) {
        address.setName(text(address.getName(), 80, "请填写姓名（最多80字） / Укажите имя"));
        address.setPhone(com.utils.RussianPhone.normalize(address.getPhone()));
        address.setAddress(text(address.getAddress(), 200, "请填写地址（最多200字） / Укажите адрес"));
        address.setIsdefault("是".equals(address.getIsdefault()) ? "是" : "否");
    }
    private R forbidden() { return R.error(403, "无权访问此地址 / Нет доступа к адресу"); }

    @RequestMapping("/page")
    public R page(@RequestParam Map<String, Object> params, AddressEntity address, HttpServletRequest request) {
        if (!admin(request)) address.setUserid(uid(request));
        EntityWrapper<AddressEntity> wrapper = new EntityWrapper<AddressEntity>();
        PageUtils page = addressService.queryPage(params, MPUtil.sort(MPUtil.between(MPUtil.likeOrEq(wrapper, address), params), params));
        return R.ok().put("data", page);
    }

    @RequestMapping("/list")
    public R list(@RequestParam Map<String, Object> params, AddressEntity address, HttpServletRequest request) {
        if (!admin(request)) address.setUserid(uid(request));
        EntityWrapper<AddressEntity> wrapper = new EntityWrapper<AddressEntity>();
        PageUtils page = addressService.queryPage(params, MPUtil.sort(MPUtil.between(MPUtil.likeOrEq(wrapper, address), params), params));
        return R.ok().put("data", page);
    }

    @RequestMapping("/info/{id}")
    public R info(@PathVariable("id") Long id, HttpServletRequest request) {
        AddressEntity address = addressService.selectById(id);
        return owns(address, request) ? R.ok().put("data", address) : forbidden();
    }

    @RequestMapping("/detail/{id}")
    public R detail(@PathVariable("id") Long id, HttpServletRequest request) { return info(id, request); }

    @org.springframework.web.bind.annotation.PostMapping({"/save", "/add"})
    public R add(@RequestBody AddressEntity address, HttpServletRequest request) {
        Long userId = uid(request);
        if (userId == null || !"yonghu".equals(request.getAttribute("tableName"))) return forbidden();
        try { validate(address); } catch (IllegalArgumentException e) { return R.error(400, e.getMessage()); }
        // Never trust a client-supplied id or userid.
        address.setId(null);
        address.setUserid(userId);
        if (!book.saveAddress(address, true)) return forbidden();
        return R.ok().put("data", address);
    }

    @RequestMapping("/update")
    public R update(@RequestBody AddressEntity changes, HttpServletRequest request) {
        if (changes.getId() == null) return R.error(400, "请选择地址 / Выберите адрес");
        AddressEntity stored = addressService.selectById(changes.getId());
        if (!owns(stored, request)) return forbidden();
        // Only contact details are mutable. Ownership and id remain untouched.
        stored.setName(changes.getName());
        stored.setPhone(changes.getPhone());
        stored.setAddress(changes.getAddress());
        stored.setIsdefault(changes.getIsdefault());
        try { validate(stored); } catch (IllegalArgumentException e) { return R.error(400, e.getMessage()); }
        return book.saveAddress(stored, false) ? R.ok() : forbidden();
    }

    @RequestMapping("/default")
    public R defaultAddress(HttpServletRequest request) {
        if (uid(request) == null) return forbidden();
        AddressEntity address = addressService.selectOne(new EntityWrapper<AddressEntity>()
                .eq("isdefault", "是").eq("userid", uid(request)));
        return R.ok().put("data", address);
    }

    @RequestMapping("/delete")
    public R delete(@RequestBody Long[] ids, HttpServletRequest request) {
        if (ids == null || ids.length == 0 || ids.length > 100) return R.error(400, "地址列表无效 / Некорректные адреса");
        if (uid(request) == null || Arrays.asList(ids).contains(null)) return forbidden();
        return book.deleteAddresses(uid(request), admin(request), Arrays.asList(ids)) ? R.ok() : forbidden();
    }

}
