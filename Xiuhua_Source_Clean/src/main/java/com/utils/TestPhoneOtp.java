package com.utils;

import java.security.SecureRandom;
import java.security.MessageDigest;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

/** Local simulation only; never use this delivery mechanism in production. */
public final class TestPhoneOtp {
    public static final String ACCOUNT_PREFIX = "otp_test_";
    public static final String TOKEN_PREFIX = "otp-test-";
    private static final SecureRandom RANDOM = new SecureRandom();
    private final Map<String, Challenge> challenges = new HashMap<>();
    public static boolean production() { return "production".equalsIgnoreCase(System.getenv("XIUHUA_ENV")) || "prod".equalsIgnoreCase(System.getenv("XIUHUA_ENV")); }
    public static boolean enabled() { return !production() && "true".equalsIgnoreCase(System.getenv("XIUHUA_OTP_TEST_ONLY")); }
    public static boolean localHost(String host) { return "localhost".equalsIgnoreCase(host) || "127.0.0.1".equals(host); }
    public static String normalize(String value) {
        if (value == null || !value.matches("[+0-9() -]{1,24}")) return "";
        String n = value.replaceAll("[^0-9]", "");
        if (n.length() == 10) n = "7" + n;
        if (n.length() == 11 && n.startsWith("8")) n = "7" + n.substring(1);
        return "+" + n;
    }
    public static boolean allowed(String phone) { return "+70000000001".equals(phone) || "+70000000002".equals(phone); }
    public static String account(String phone) { return ACCOUNT_PREFIX + phone.substring(1); }
    public static String token() { return TOKEN_PREFIX + UUID.randomUUID().toString().replace("-", "") + UUID.randomUUID().toString().replace("-", ""); }
    public static final class Issued {
        public final String id, code;
        Issued(String id, String code) { this.id = id; this.code = code; }
    }
    private static final class Challenge {
        String id; byte[] digest; long issued; int attempts; boolean used;
    }
    private static byte[] digest(String id, String code) {
        try { return MessageDigest.getInstance("SHA-256").digest((id + ":" + code).getBytes(StandardCharsets.UTF_8)); }
        catch (Exception ex) { throw new IllegalStateException(ex); }
    }
    public synchronized Issued issue(String phone, long now) {
        if (!allowed(phone)) throw new IllegalArgumentException("仅允许指定测试号码 / Только тестовые номера");
        Challenge old = challenges.get(phone);
        if (old != null && now - old.issued < 60000L) throw new IllegalStateException("请在60秒后重发 / Повторите через 60 секунд");
        Challenge c = new Challenge();
        c.id = UUID.randomUUID().toString();
        String code = String.format(Locale.ROOT, "%06d", RANDOM.nextInt(1000000));
        c.digest = digest(c.id, code); c.issued = now;
        challenges.put(phone,c);
        return new Issued(c.id,code);
    }
    public synchronized boolean verify(String phone, String id, String code, long now) {
        if (!allowed(phone) || id == null || code == null || !code.matches("[0-9]{6}")) return false;
        Challenge c = challenges.get(phone);
        if (c == null || !c.id.equals(id) || c.used || c.attempts >= 5 || now-c.issued >= 300000L || now<c.issued) return false;
        c.attempts++;
        if (!MessageDigest.isEqual(c.digest,digest(id,code))) return false;
        c.used = true;
        return true;
    }
}
