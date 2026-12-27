-- Additive. Never replace an active media object in place. Historical rows
-- survive a dish deletion, while the active pointer is cleared by MySQL.
SET NAMES utf8mb4;
CREATE TEMPORARY TABLE v23_guard (issue VARCHAR(60) PRIMARY KEY);
INSERT INTO v23_guard VALUES ('wrong_baseline');
INSERT INTO v23_guard SELECT 'wrong_baseline' WHERE
  NOT EXISTS (SELECT 1 FROM xiuhua_schema_history WHERE version_no=22) OR
  (SELECT MAX(version_no) FROM xiuhua_schema_history)>23;
DROP TEMPORARY TABLE v23_guard;

CREATE TABLE IF NOT EXISTS xiuhua_dish_media (
    object_name VARCHAR(80) CHARACTER SET ascii NOT NULL PRIMARY KEY,
    dish_id BIGINT NOT NULL,
    active_dish_id BIGINT NULL,
    original_path TEXT NULL,
    file_sha256 CHAR(64) CHARACTER SET ascii NOT NULL,
    byte_count INT UNSIGNED NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    retired_at TIMESTAMP NULL,
    UNIQUE KEY uq_active_dish_photo (active_dish_id),
    KEY ix_media_dish (dish_id,created_at),
    CONSTRAINT fk_media_current_dish FOREIGN KEY (active_dish_id) REFERENCES dishes(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT IGNORE INTO xiuhua_schema_history(version_no) VALUES (23);
