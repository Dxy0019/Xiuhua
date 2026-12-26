-- Apply to isolated QA / fresh installations first. Re-enabling does not restore revoked tokens.
CREATE TABLE IF NOT EXISTS xiuhua_disabled_accounts (
    user_id BIGINT NOT NULL PRIMARY KEY,
    disabled_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    disabled_by BIGINT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
