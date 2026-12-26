package com.utils;

import org.junit.Test;
import static org.junit.Assert.*;

public class LoginThrottleTest {
    @Test public void keysAndThresholdsAreSeparate() {
        String user = "unit-account", source = "unit-ip";
        try {
            for (int i=0; i<6; i++) {
                assertFalse(LoginThrottle.blocked(user));
                LoginThrottle.fail(user);
                LoginThrottle.fail(source);
            }
            assertTrue(LoginThrottle.blocked(user));
            assertFalse(LoginThrottle.blocked(source, 30));
            LoginThrottle.success(user);
            assertFalse(LoginThrottle.blocked(user));
            assertTrue(LoginThrottle.blocked(source, 6));
        } finally {
            LoginThrottle.success(user);
            LoginThrottle.success(source);
        }
    }

    @Test public void blankPasswordsCannotAuthenticate() {
        assertFalse(PasswordSecurity.matches("", ""));
    }
}
