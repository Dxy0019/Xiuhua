package com.utils;

import org.junit.Test;
import static org.junit.Assert.*;

public class PasswordSecurityTest {
    @Test public void passwordRoundTrip() {
        String value = PasswordSecurity.hash("Synthetic-Only");
        assertTrue(PasswordSecurity.isHashed(value));
        assertTrue(PasswordSecurity.matches("Synthetic-Only", value));
        assertFalse(PasswordSecurity.matches("wrong", value));
    }

    @Test public void passwordLength() {
        assertFalse(PasswordSecurity.validNewPassword("short"));
        assertTrue(PasswordSecurity.validNewPassword("12345678"));
        assertFalse(PasswordSecurity.validNewPassword(new String(new char[73]).replace('\0', 'x')));
    }
}
