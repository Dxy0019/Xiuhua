package com.utils;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.Base64;
import javax.crypto.SecretKeyFactory;
import javax.crypto.spec.PBEKeySpec;

/**
 * PBKDF2 password storage for the legacy Java 8 application.
 * Format: pbkdf2_sha256$iterations$base64(salt)$base64(derived key)
 * Existing plaintext passwords are accepted only for a one-time login migration.
 */
public final class PasswordSecurity {
    private static final String PREFIX = "pbkdf2_sha256$";
    private static final int ITERATIONS = 180000;
    private static final int SALT_BYTES = 16;
    private static final int KEY_BITS = 256;
    private static final SecureRandom RANDOM = new SecureRandom();

    private PasswordSecurity() { }

    public static boolean isHashed(String stored) {
        return stored != null && stored.startsWith(PREFIX);
    }

    public static String hash(String password) {
        if (password == null) throw new IllegalArgumentException("Password is required");
        byte[] salt = new byte[SALT_BYTES];
        RANDOM.nextBytes(salt);
        byte[] key = derive(password, salt, ITERATIONS);
        return PREFIX + ITERATIONS + "$" + Base64.getEncoder().encodeToString(salt)
                + "$" + Base64.getEncoder().encodeToString(key);
    }

    public static boolean matches(String supplied, String stored) {
        if (supplied == null || supplied.isEmpty() || supplied.length() > 256 || stored == null || stored.isEmpty()) return false;
        if (TestPhoneOtp.production() && !isHashed(stored)) return false;
        if (!isHashed(stored)) {
            // Legacy plaintext account: upgraded to PBKDF2 after successful login.
            return MessageDigest.isEqual(supplied.getBytes(StandardCharsets.UTF_8),
                    stored.getBytes(StandardCharsets.UTF_8));
        }
        try {
            String[] parts = stored.split("\\$", -1);
            if (parts.length != 4 || !"pbkdf2_sha256".equals(parts[0])) return false;
            int rounds = Integer.parseInt(parts[1]);
            if (rounds < 100000 || rounds > 2000000) return false;
            byte[] salt = Base64.getDecoder().decode(parts[2]);
            byte[] expected = Base64.getDecoder().decode(parts[3]);
            if (salt.length != SALT_BYTES || expected.length != KEY_BITS / 8) return false;
            return MessageDigest.isEqual(derive(supplied, salt, rounds), expected);
        } catch (RuntimeException ex) {
            return false;
        }
    }

    public static boolean validNewPassword(String password) {
        return password != null && password.length() >= 8 && password.length() <= 72;
    }

    private static byte[] derive(String password, byte[] salt, int rounds) {
        PBEKeySpec spec = new PBEKeySpec(password.toCharArray(), salt, rounds, KEY_BITS);
        try {
            return SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).getEncoded();
        } catch (Exception ex) {
            throw new IllegalStateException("PBKDF2 is unavailable", ex);
        } finally {
            spec.clearPassword();
        }
    }
}
