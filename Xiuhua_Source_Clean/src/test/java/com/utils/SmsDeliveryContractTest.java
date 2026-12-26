package com.utils;

import org.junit.Test;

import java.net.SocketTimeoutException;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import static org.junit.Assert.*;

/** Offline policy examples. No public controller, network, real recipients or secrets. */
public class SmsDeliveryContractTest {
    private static final String A = "+70000000001";
    private static final String B = "+70000000002";
    private enum Reply { ACCEPTED, NOT_ACCEPTED_RETRYABLE, THROTTLED, DENIED, TIMEOUT }
    private enum Result { ACCEPTED, LIMITED, REJECTED, UNKNOWN, CONFLICT }

    private interface Delivery {
        Reply submit(String key, String phone, TestPhoneOtp.Issued challenge) throws SocketTimeoutException;
    }

    private static final class ScriptedDelivery implements Delivery {
        private final List<Reply> script;
        private final List<String> keys = new ArrayList<>();
        private TestPhoneOtp.Issued last;
        ScriptedDelivery(Reply... replies) { script = Arrays.asList(replies); }

        @Override public Reply submit(String key, String phone, TestPhoneOtp.Issued challenge)
                throws SocketTimeoutException {
            assertTrue(TestPhoneOtp.allowed(phone));
            if (keys.contains(key)) assertTrue(last == challenge);
            last = challenge;
            Reply reply = script.get(keys.size());
            keys.add(key);
            if (reply == Reply.TIMEOUT) {
                // A provider exception may contain private data. Never forward its message.
                throw new SocketTimeoutException("synthetic diagnostic " + phone + " " + challenge.code);
            }
            return reply;
        }
    }

    private static final class Receipt {
        final String phone;
        final Result result;
        Receipt(String phone, Result result) { this.phone = phone; this.result = result; }
    }

    /** Test fixture only. Budget is scoped to one scenario, never a production quota. */
    private static final class Scenario {
        final TestPhoneOtp otp = new TestPhoneOtp();
        final Map<String, Receipt> receipts = new HashMap<>();
        final Delivery delivery;
        int budget;
        Scenario(int budget, Delivery delivery) { this.budget = budget; this.delivery = delivery; }

        synchronized Result request(String key, String input, long now) {
            String phone = TestPhoneOtp.normalize(input);
            if (key == null || key.trim().isEmpty() || !TestPhoneOtp.allowed(phone)) return Result.REJECTED;
            Receipt old = receipts.get(key);
            if (old != null) return old.phone.equals(phone) ? old.result : Result.CONFLICT;
            if (budget <= 0) return Result.LIMITED;
            TestPhoneOtp.Issued challenge;
            try {
                challenge = otp.issue(phone, now);
            } catch (IllegalStateException tooSoon) {
                return Result.LIMITED;
            }
            Result result = deliver(key, phone, challenge);
            receipts.put(key, new Receipt(phone, result));
            return result;
        }

        private Result deliver(String key, String phone, TestPhoneOtp.Issued challenge) {
            for (int attempt = 0; attempt < 2; attempt++) {
                if (budget <= 0) return Result.LIMITED;
                budget--;
                Reply reply;
                try {
                    reply = delivery.submit(key, phone, challenge);
                } catch (SocketTimeoutException ambiguous) {
                    return Result.UNKNOWN;
                }
                if (reply == Reply.ACCEPTED) return Result.ACCEPTED;
                if (reply == Reply.THROTTLED) return Result.LIMITED;
                if (reply != Reply.NOT_ACCEPTED_RETRYABLE) return Result.REJECTED;
            }
            return Result.REJECTED;
        }
    }

    @Test public void normalizedReplayAndConflictingRecipientsCannotDoubleSend() {
        ScriptedDelivery service = new ScriptedDelivery(Reply.ACCEPTED);
        Scenario scenario = new Scenario(3, service);
        assertEquals(Result.REJECTED, scenario.request("key", "invalid", 0));
        assertEquals(Result.REJECTED, scenario.request("", A, 0));
        assertEquals(Result.ACCEPTED, scenario.request("key", "8 (000) 000-00-01", 0));
        assertEquals(Result.ACCEPTED, scenario.request("key", A, 60001));
        assertEquals(Result.CONFLICT, scenario.request("key", B, 60002));
        assertEquals(1, service.keys.size());
    }

    @Test public void cooldownAndSharedBudgetAreIndependent() {
        ScriptedDelivery service = new ScriptedDelivery(Reply.ACCEPTED, Reply.ACCEPTED);
        Scenario scenario = new Scenario(2, service);
        assertEquals(Result.ACCEPTED, scenario.request("1", A, 0));
        assertEquals(Result.LIMITED, scenario.request("2", A, 59999));
        assertEquals(Result.ACCEPTED, scenario.request("3", A, 60000));
        assertEquals(Result.LIMITED, scenario.request("4", B, 60001));
        assertEquals(Arrays.asList("1", "3"), service.keys);
    }

    @Test public void ambiguousTimeoutIsRedactedAndNeverAutomaticallyRetried() {
        ScriptedDelivery service = new ScriptedDelivery(Reply.TIMEOUT);
        Scenario scenario = new Scenario(3, service);
        assertEquals(Result.UNKNOWN, scenario.request("key", A, 0));
        assertEquals(Result.UNKNOWN, scenario.request("key", A, 90000));
        assertEquals(1, service.keys.size());
    }

    @Test public void onlyExplicitNonAcceptanceAllowsOneRetryWithSameKeyAndCode() {
        ScriptedDelivery service = new ScriptedDelivery(Reply.NOT_ACCEPTED_RETRYABLE, Reply.ACCEPTED);
        Scenario scenario = new Scenario(2, service);
        assertEquals(Result.ACCEPTED, scenario.request("key", A, 0));
        assertEquals(Arrays.asList("key", "key"), service.keys);
        assertEquals(0, scenario.budget);
        TestPhoneOtp.Issued c = service.last;
        assertTrue(scenario.otp.verify(A, c.id, c.code, 299999));
        assertFalse(scenario.otp.verify(A, c.id, c.code, 299999));
    }

    @Test public void retriesStopAtBudgetOrAttemptLimit() {
        Reply transientFailure = Reply.NOT_ACCEPTED_RETRYABLE;
        Scenario noBudget = new Scenario(1, new ScriptedDelivery(transientFailure));
        assertEquals(Result.LIMITED, noBudget.request("key", A, 0));
        Scenario twice = new Scenario(3, new ScriptedDelivery(transientFailure, transientFailure));
        assertEquals(Result.REJECTED, twice.request("key", A, 0));
        assertEquals(1, twice.budget);
    }

    @Test public void providerRateLimitAndPermanentDenialNeverTriggerImmediateRetries() {
        ScriptedDelivery service = new ScriptedDelivery(Reply.THROTTLED, Reply.DENIED);
        Scenario scenario = new Scenario(4, service);
        assertEquals(Result.LIMITED, scenario.request("1", A, 0));
        assertEquals(Result.REJECTED, scenario.request("2", B, 1));
        assertEquals(Arrays.asList("1", "2"), service.keys);
    }

    @Test public void localChallengesExpireAndLockAfterFiveInvalidCodes() {
        TestPhoneOtp otp = new TestPhoneOtp();
        TestPhoneOtp.Issued a = otp.issue(A, 0);
        assertFalse(otp.verify(A, a.id, a.code, 300000));
        TestPhoneOtp.Issued b = otp.issue(B, 0);
        String wrong = b.code.equals("000000") ? "111111" : "000000";
        for (int i = 0; i < 5; i++) assertFalse(otp.verify(B, b.id, wrong, i));
        assertFalse(otp.verify(B, b.id, b.code, 5));
    }
}
