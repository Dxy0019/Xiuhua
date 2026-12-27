-- Additive. Existing accounts and orders have no implied consent.
SET NAMES utf8mb4;
CREATE TEMPORARY TABLE v24_guard (issue VARCHAR(60) PRIMARY KEY);
INSERT INTO v24_guard VALUES ('wrong_baseline');
INSERT INTO v24_guard SELECT 'wrong_baseline' WHERE
  NOT EXISTS (SELECT 1 FROM xiuhua_schema_history WHERE version_no=23) OR
  (SELECT MAX(version_no) FROM xiuhua_schema_history)>24;
DROP TEMPORARY TABLE v24_guard;

-- Store decisions only. No contact details, IP address, user agent or token.
-- An otherwise deletable account leaves no reference usable by a future account.
CREATE TABLE IF NOT EXISTS xiuhua_legal_events (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NULL,
    document_code VARCHAR(16) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    document_version VARCHAR(32) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    legal_language CHAR(2) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    accepted TINYINT NOT NULL,
    order_prefix CHAR(34) NULL,
    recorded_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    UNIQUE KEY uq_legal_order (order_prefix),
    KEY ix_legal_user_document (user_id,document_code,id),
    CONSTRAINT fk_legal_customer FOREIGN KEY (user_id) REFERENCES customers(id) ON DELETE SET NULL,
    CONSTRAINT fk_legal_order FOREIGN KEY (order_prefix) REFERENCES xiuhua_orders(order_prefix),
    CONSTRAINT ck_legal_language CHECK (legal_language IN ('zh','ru')),
    CONSTRAINT ck_legal_event CHECK (
        (document_code='offer' AND accepted=1 AND order_prefix IS NOT NULL) OR
        (document_code='terms' AND accepted=1 AND order_prefix IS NULL) OR
        (document_code IN ('consent','marketing') AND accepted IN (0,1) AND order_prefix IS NULL)
    )
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT IGNORE INTO xiuhua_schema_history(version_no) VALUES (24);
