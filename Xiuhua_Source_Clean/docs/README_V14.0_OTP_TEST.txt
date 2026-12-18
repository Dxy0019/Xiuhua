V14.0 OTP TEST — requires V13.2. Windows local development ONLY.
No SMS, no live payments, no personal data, no public tunnel.
Use three compose files: compose.yaml, compose.yookassa-test.yaml, compose.otp-test.yaml.
No SQL migration: reserved otp_test_ accounts and independent token rows in existing tables.
Login page redirects to test page when enabled on localhost or 127.0.0.1.
Use +70000000001 or +70000000002. Code appears in local page.
30-day fixed expiration; no automatic renewal; legacy Token header and localStorage retained for compatibility.
Admin sign-in preserves OTP customer credentials; full legacy admin/customer isolation not guaranteed.
Disable by recreating web without compose.otp-test.yaml. Test tokens are rejected with flag disabled.
Legacy accounts are not linked to test phones; existing customer orders remain unchanged.
Do not use these test accounts with real customer data.
Existing homepage is intentionally unchanged to preserve local mobile-grid fixes; old login/register labels may remain but both lead to OTP in local test mode.
