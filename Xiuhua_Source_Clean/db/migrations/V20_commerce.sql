-- V20, additive. Receipts remain pending until an approved fiscal adapter exists.
SET NAMES utf8mb4;
CREATE TABLE IF NOT EXISTS xiuhua_refunds (
  refund_id VARCHAR(80) NOT NULL PRIMARY KEY,
  payment_id VARCHAR(80) NOT NULL,
  food DECIMAL(14,2) NOT NULL,
  delivery DECIMAL(14,2) NOT NULL,
  currency CHAR(3) NOT NULL,
  status VARCHAR(16) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY ix_refund_payment(payment_id,status),
  FOREIGN KEY(payment_id) REFERENCES xiuhua_payment_attempts(payment_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS xiuhua_financial_events (
  event_id VARCHAR(96) PRIMARY KEY,
  order_prefix CHAR(34) NOT NULL,
  food DECIMAL(14,2) NOT NULL,
  delivery DECIMAL(14,2) NOT NULL,
  receipt_status VARCHAR(24) NOT NULL DEFAULT 'pending_review',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY ix_receipt_review(receipt_status,created_at),
  FOREIGN KEY(order_prefix) REFERENCES xiuhua_orders(order_prefix)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Each credit and reversal keeps its original rate. There is no spendable wallet in this trial.
CREATE TABLE IF NOT EXISTS xiuhua_points (
  event_id VARCHAR(96) PRIMARY KEY,
  order_prefix CHAR(34) NOT NULL,
  user_id BIGINT NOT NULL,
  net_food DECIMAL(14,2) NOT NULL,
  rate_percent INT NOT NULL,
  points BIGINT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY ix_points_user(user_id,created_at),
  FOREIGN KEY(order_prefix) REFERENCES xiuhua_orders(order_prefix),
  FOREIGN KEY(event_id) REFERENCES xiuhua_financial_events(event_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
