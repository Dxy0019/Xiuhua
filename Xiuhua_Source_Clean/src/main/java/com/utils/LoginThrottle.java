package com.utils;

import java.util.HashMap;
import java.util.Map;

/** Bounded, process-local failure counters. Multi-instance deployments need a shared store. */
public final class LoginThrottle {
    private static final long WINDOW_MS = 10 * 60 * 1000L;
    private static final int CAPACITY = 10000;
    private static final Map<String, Attempt> ATTEMPTS = new HashMap<>();

    private LoginThrottle() {}

    private static class Attempt {
        int count;
        long until;
    }

    public static boolean blocked(String key) { return blocked(key, 6); }

    public static synchronized boolean blocked(String key, int limit) {
        long now = System.currentTimeMillis();
        Attempt attempt = ATTEMPTS.get(key);
        if (attempt != null && attempt.until <= now) {
            ATTEMPTS.remove(key);
            attempt = null;
        }
        if (attempt != null) return attempt.count >= limit;
        if (ATTEMPTS.size() >= CAPACITY) ATTEMPTS.entrySet().removeIf(e -> e.getValue().until <= now);
        return ATTEMPTS.size() >= CAPACITY;
    }

    public static synchronized void fail(String key) {
        long now = System.currentTimeMillis();
        if (!ATTEMPTS.containsKey(key) && ATTEMPTS.size() >= CAPACITY) return;
        Attempt attempt = ATTEMPTS.computeIfAbsent(key, k -> new Attempt());
        if (attempt.until <= now) {
            attempt.count = 0;
            attempt.until = now + WINDOW_MS;
        }
        attempt.count++;
    }

    public static synchronized void success(String key) {
        ATTEMPTS.remove(key);
    }
}
