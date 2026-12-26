package com.utils;

/** Canonical phone used for customer profiles, saved addresses and checkout. */
public final class RussianPhone {
    private RussianPhone() {}

    public static String normalize(String value) {
        String phone = value == null ? "" : value.trim();
        if (phone.length() <= 24 && phone.matches("(?:\\+7|[78])[0-9 ()-]*")) {
            String digits = phone.replaceAll("[ ()-]", "");
            if (digits.startsWith("+")) digits = digits.substring(1);
            if (digits.length() == 11) return "+7" + digits.substring(1);
        }
        throw new IllegalArgumentException("请输入有效的俄罗斯手机号 / Неверный номер телефона +7");
    }
}
