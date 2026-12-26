-- V19: stop writers and take a verified snapshot before upgrading an existing schema.
-- MySQL DDL commits implicitly. Restore the snapshot on failed migration before reopening.
SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS xiuhua_orders (
  order_prefix CHAR(34) NOT NULL PRIMARY KEY,
  user_id BIGINT NOT NULL,
  request_hash CHAR(64) NULL,
  mode VARCHAR(16) NOT NULL,
  payment_mode VARCHAR(16) NOT NULL,
  payment_status VARCHAR(24) NOT NULL DEFAULT 'unpaid',
  status VARCHAR(32) NOT NULL,
  delivery_status VARCHAR(24) NOT NULL DEFAULT 'none',
  subtotal DECIMAL(14,2) NOT NULL DEFAULT 0,
  delivery_fee DECIMAL(14,2) NULL,
  recipient VARCHAR(80) NULL,
  phone VARCHAR(24) NULL,
  destination VARCHAR(200) NULL,
  no_intercom TINYINT NOT NULL DEFAULT 0,
  line_count INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY ix_xh_order_owner (user_id, created_at),
  KEY ix_xh_order_status (status, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS xiuhua_order_history (
  id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  order_prefix CHAR(34) NOT NULL,
  actor_type VARCHAR(16) NOT NULL,
  actor_id BIGINT NULL,
  event_type VARCHAR(24) NOT NULL,
  previous_status VARCHAR(32) NULL,
  new_status VARCHAR(32) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY ix_history_order (order_prefix, id),
  CONSTRAINT fk_history_order FOREIGN KEY (order_prefix) REFERENCES xiuhua_orders(order_prefix)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- A missing stock row preserves the old unlimited model. Zero means sold out.
CREATE TABLE IF NOT EXISTS xiuhua_stock (
  dish_id BIGINT NOT NULL PRIMARY KEY,
  available INT UNSIGNED NOT NULL,
  CONSTRAINT fk_stock_dish FOREIGN KEY (dish_id) REFERENCES xiaochixinxi(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

SET @ddl = IF(EXISTS(
  SELECT 1 FROM information_schema.columns WHERE table_schema=DATABASE()
  AND table_name='orders' AND column_name='order_prefix'
), 'SELECT 1', 'ALTER TABLE orders
  MODIFY COLUMN address VARCHAR(512) NULL,
  ADD COLUMN order_prefix CHAR(34) CHARACTER SET utf8mb4 NULL,
  ADD COLUMN stock_reserved TINYINT NOT NULL DEFAULT 0,
  ADD KEY ix_order_lines (order_prefix,userid),
  ADD KEY ix_order_customer (userid,order_prefix,addtime),
  ADD CONSTRAINT fk_line_order FOREIGN KEY (order_prefix) REFERENCES xiuhua_orders(order_prefix)');
PREPARE stmt FROM @ddl;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- Reconcile only complete, unambiguous prefix groups. Do not invent personal
-- fields or amounts from text. Unmapped lines remain readable for manual review.
START TRANSACTION;
INSERT INTO xiuhua_orders
  (order_prefix,user_id,mode,payment_mode,payment_status,status,delivery_status,
   subtotal,line_count,created_at)
SELECT UPPER(LEFT(orderid,34)), MIN(userid),
       CASE WHEN MIN(address) LIKE '自取 / Самовывоз | %' THEN 'pickup'
            WHEN MIN(address) LIKE '外卖 / Доставка | %' THEN 'delivery' ELSE 'legacy' END,
       'legacy', 'unverified', MIN(status),
       CASE WHEN MIN(status)='配送中' THEN 'in_transit' ELSE 'none' END,
       SUM(total),COUNT(*),MIN(addtime)
FROM orders
WHERE order_prefix IS NULL AND UPPER(orderid) REGEXP '^XH[0-9A-F]{32}[0-9]{2}$'
GROUP BY UPPER(LEFT(orderid,34))
HAVING COUNT(*) BETWEEN 1 AND 30 AND MIN(userid)=MAX(userid)
   AND COUNT(status)=COUNT(*) AND MIN(status)=MAX(status)
   AND MIN(address)=MAX(address) AND COUNT(address)=COUNT(*)
   AND MIN(RIGHT(orderid,2))='01' AND MAX(CAST(RIGHT(orderid,2) AS UNSIGNED))=COUNT(*)
ON DUPLICATE KEY UPDATE order_prefix=xiuhua_orders.order_prefix;

UPDATE orders o JOIN xiuhua_orders h
ON BINARY UPPER(LEFT(o.orderid,34))=BINARY h.order_prefix AND h.user_id=o.userid
SET o.order_prefix=h.order_prefix
WHERE o.order_prefix IS NULL AND h.payment_mode='legacy'
  AND UPPER(o.orderid) REGEXP '^XH[0-9A-F]{32}[0-9]{2}$';

INSERT INTO xiuhua_order_history(order_prefix,actor_type,event_type,new_status)
SELECT h.order_prefix,'system','migrate',h.status FROM xiuhua_orders h
WHERE h.payment_mode='legacy' AND NOT EXISTS
  (SELECT 1 FROM xiuhua_order_history a WHERE a.order_prefix=h.order_prefix);
COMMIT;

-- Reconcile counts and totals after upgrade and review every unmapped line.
SELECT COUNT(*) AS unmapped_lines FROM orders WHERE order_prefix IS NULL;
SELECT h.order_prefix FROM xiuhua_orders h LEFT JOIN orders o ON o.order_prefix=h.order_prefix
GROUP BY h.order_prefix,h.line_count,h.subtotal
HAVING COUNT(o.id)<>h.line_count OR SUM(o.total)<>h.subtotal;
