package com.utils;

import java.util.concurrent.ConcurrentHashMap;

/** Small in-process login attempt throttle. For multi-instance production use a shared store. */
public final class LoginThrottle {
    private static final int MAX_FAILURES = 6;
    private static final long WINDOW_MS = 10 * 60 * 1000L;
    private static final ConcurrentHashMap<String, Attempt> ATTEMPTS = new ConcurrentHashMap<>();

    private LoginThrottle() { }

    private static class Attempt {
        int count;
        long until;
    }

    public static boolean blocked(String key) {
        Attempt a = ATTEMPTS.get(key);
        if (a == null) return false;
        synchronized (a) {
            if (a.until < System.currentTimeMillis()) {
                ATTEMPTS.remove(key, a);
                return false;
            }
            return a.count >= MAX_FAILURES;
        }
    }

    public static void fail(String key) {
        Attempt a = ATTEMPTS.computeIfAbsent(key, k -> new Attempt());
        synchronized (a) {
            if (a.until < System.currentTimeMillis()) a.count = 0;
            a.until = System.currentTimeMillis() + WINDOW_MS;
            a.count++;
        }
        // Avoid indefinite growth on a public-facing endpoint.
        if (ATTEMPTS.size() > 10000) ATTEMPTS.entrySet().removeIf(e -> e.getValue().until < System.currentTimeMillis());
    }

    public static void success(String key) {
        ATTEMPTS.remove(key);
    }
}
