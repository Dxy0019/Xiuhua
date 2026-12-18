-- V13: Run ONCE against the existing jspmh50w9 database after backing it up.
-- No existing tables, orders, users or photos are deleted or altered.
CREATE TABLE IF NOT EXISTS `xiuhua_payment_attempts` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `order_prefix` VARCHAR(40) NOT NULL,
  `user_id` BIGINT NOT NULL,
  `amount` DECIMAL(12,2) NOT NULL,
  `payment_id` VARCHAR(80) DEFAULT NULL,
  `confirmation_url` VARCHAR(1500) DEFAULT NULL,
  `idempotence_key` VARCHAR(36) NOT NULL,
  `status` VARCHAR(32) NOT NULL DEFAULT 'creating',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_xh_payment_order` (`order_prefix`),
  UNIQUE KEY `uq_xh_payment_id` (`payment_id`),
  UNIQUE KEY `uq_xh_payment_idem` (`idempotence_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
