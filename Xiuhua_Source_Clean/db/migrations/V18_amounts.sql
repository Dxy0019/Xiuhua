-- V18 (MySQL 5.7+). Apply after V17 in ONE mysql session, without --force.
-- Stop writers and verify a restorable snapshot first. MySQL DDL auto-commits.
-- Keep the snapshot until V19 counts, balances and grouped orders are verified.
-- On failure restore the snapshot before enabling writes. Never cast back to FLOAT.
SET NAMES utf8mb4;
SET @saved_mode=@@SESSION.sql_mode;
SET SESSION sql_mode=CONCAT_WS(',',NULLIF(@saved_mode,''),'STRICT_ALL_TABLES');

-- Staging tables retain the expected value of every amount at kopeck precision.
-- NULL and zero remain distinct. Compare order number, owner and quantity as well.
CREATE TEMPORARY TABLE before_v18_orders AS
  SELECT id,orderid,userid,buynumber,CAST(price AS DECIMAL(14,2)) price,
         CAST(discountprice AS DECIMAL(14,2)) discountprice,
         CAST(total AS DECIMAL(14,2)) total,CAST(discounttotal AS DECIMAL(14,2)) discounttotal
  FROM orders;
CREATE TEMPORARY TABLE before_v18_cart AS
  SELECT id,userid,goodid,buynumber,CAST(price AS DECIMAL(14,2)) price,
         CAST(discountprice AS DECIMAL(14,2)) discountprice FROM cart;
CREATE TEMPORARY TABLE before_v18_dishes AS
  SELECT id,CAST(price AS DECIMAL(14,2)) price FROM xiaochixinxi;
CREATE TEMPORARY TABLE before_v18_balance AS
  SELECT id,CAST(money AS DECIMAL(14,2)) money FROM yonghu;

-- A duplicated assertion label stops mysql before further changes. No stored
-- routine privileges needed. Reconcile exceptional lines manually, never write
-- a recomputed amount into a historical order.
CREATE TEMPORARY TABLE v18_check (assertion VARCHAR(64) PRIMARY KEY);
INSERT INTO v18_check VALUES ('review_old_order_amounts'),('reconcile_amounts_after_v18');
SELECT COUNT(*) AS order_lines_before, SUM(total) AS total_before FROM before_v18_orders;
SELECT id AS review_line FROM before_v18_orders
WHERE buynumber<1 OR price<0 OR total<0 OR price*buynumber<>total;
INSERT INTO v18_check SELECT 'review_old_order_amounts' FROM before_v18_orders
WHERE buynumber<1 OR price<0 OR total<0 OR price*buynumber<>total LIMIT 1;

ALTER TABLE cart
  MODIFY price DECIMAL(14,2) NULL DEFAULT NULL COMMENT '单价',
  MODIFY discountprice DECIMAL(14,2) NULL DEFAULT NULL COMMENT '会员价';
ALTER TABLE xiaochixinxi MODIFY price DECIMAL(14,2) NOT NULL COMMENT '价格';
ALTER TABLE yonghu MODIFY money DECIMAL(14,2) NULL DEFAULT 0 COMMENT '余额';
ALTER TABLE orders
  MODIFY price DECIMAL(14,2) NOT NULL DEFAULT 0 COMMENT '价格/积分',
  MODIFY discountprice DECIMAL(14,2) NULL DEFAULT 0 COMMENT '折扣价格',
  MODIFY total DECIMAL(14,2) NOT NULL DEFAULT 0 COMMENT '总价格/总积分',
  MODIFY discounttotal DECIMAL(14,2) NULL DEFAULT 0 COMMENT '折扣总价格';

CREATE TEMPORARY TABLE v18_difference AS
  SELECT 'orders' AS source_table,b.id FROM before_v18_orders b LEFT JOIN orders t ON t.id=b.id
    WHERE t.id IS NULL OR b.orderid<>t.orderid OR b.userid<>t.userid OR b.buynumber<>t.buynumber
       OR b.price<>t.price OR b.total<>t.total OR NOT (b.discountprice<=>t.discountprice)
       OR NOT (b.discounttotal<=>t.discounttotal)
  UNION ALL
  SELECT 'cart',b.id FROM before_v18_cart b LEFT JOIN cart t ON t.id=b.id
    WHERE t.id IS NULL OR b.userid<>t.userid OR b.goodid<>t.goodid OR b.buynumber<>t.buynumber
       OR NOT (b.price<=>t.price) OR NOT (b.discountprice<=>t.discountprice)
  UNION ALL
  SELECT 'xiaochixinxi',b.id FROM before_v18_dishes b LEFT JOIN xiaochixinxi t ON t.id=b.id
    WHERE t.id IS NULL OR b.price<>t.price
  UNION ALL
  SELECT 'yonghu',b.id FROM before_v18_balance b LEFT JOIN yonghu t ON t.id=b.id
    WHERE t.id IS NULL OR NOT (b.money<=>t.money);
SELECT COUNT(*) AS order_lines_after, SUM(total) AS total_after FROM orders;
SELECT source_table,id AS changed_id FROM v18_difference;
INSERT INTO v18_check SELECT 'reconcile_amounts_after_v18'
WHERE EXISTS (SELECT 1 FROM v18_difference)
   OR (SELECT COUNT(*) FROM before_v18_orders)<>(SELECT COUNT(*) FROM orders)
   OR (SELECT COUNT(*) FROM before_v18_cart)<>(SELECT COUNT(*) FROM cart)
   OR (SELECT COUNT(*) FROM before_v18_dishes)<>(SELECT COUNT(*) FROM xiaochixinxi)
   OR (SELECT COUNT(*) FROM before_v18_balance)<>(SELECT COUNT(*) FROM yonghu);

-- Report historical orphans separately. Do not cascade delete receipts.
SELECT COUNT(*) AS missing_order_owner FROM orders o LEFT JOIN yonghu u ON u.id=o.userid WHERE u.id IS NULL;
SELECT COUNT(*) AS missing_order_dish FROM orders o LEFT JOIN xiaochixinxi d ON d.id=o.goodid WHERE d.id IS NULL;
SELECT COUNT(*) AS missing_cart_reference FROM cart c LEFT JOIN yonghu u ON u.id=c.userid
  LEFT JOIN xiaochixinxi d ON d.id=c.goodid WHERE u.id IS NULL OR d.id IS NULL;
SELECT COUNT(*) AS missing_address_owner FROM address a LEFT JOIN yonghu u ON u.id=a.userid WHERE u.id IS NULL;

DROP TEMPORARY TABLE before_v18_orders,before_v18_cart,before_v18_dishes,before_v18_balance,v18_check,v18_difference;
SET SESSION sql_mode=@saved_mode;

-- Prefixes are kept within the 767-byte key limit on older InnoDB installations.
SET @ddl=IF(EXISTS(SELECT 1 FROM information_schema.statistics
  WHERE table_schema=DATABASE() AND table_name='cart' AND index_name='ix_cart_customer_dish'),
  'SELECT 1','ALTER TABLE cart ADD INDEX ix_cart_customer_dish (userid,tablename(32),goodid)');
PREPARE stmt FROM @ddl;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
SET @ddl=IF(EXISTS(SELECT 1 FROM information_schema.statistics
  WHERE table_schema=DATABASE() AND table_name='orders' AND index_name='ix_order_status_time'),
  'SELECT 1','ALTER TABLE orders ADD INDEX ix_order_status_time (status(24),addtime)');
PREPARE stmt FROM @ddl;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
SET @ddl=IF(EXISTS(SELECT 1 FROM information_schema.statistics
  WHERE table_schema=DATABASE() AND table_name='address' AND index_name='ix_address_customer_default'),
  'SELECT 1','ALTER TABLE address ADD INDEX ix_address_customer_default (userid,isdefault(4))');
PREPARE stmt FROM @ddl;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
SET @ddl=IF(EXISTS(SELECT 1 FROM information_schema.statistics
  WHERE table_schema=DATABASE() AND table_name='storeup' AND index_name='ix_storeup_customer_ref'),
  'SELECT 1','ALTER TABLE storeup ADD INDEX ix_storeup_customer_ref (userid,refid)');
PREPARE stmt FROM @ddl;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
SET @ddl=IF(EXISTS(SELECT 1 FROM information_schema.statistics
  WHERE table_schema=DATABASE() AND table_name='token' AND index_name='ix_token_lookup'),
  'SELECT 1','ALTER TABLE token ADD INDEX ix_token_lookup (token(120),expiratedtime)');
PREPARE stmt FROM @ddl;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
SET @ddl=IF(EXISTS(SELECT 1 FROM information_schema.statistics
  WHERE table_schema=DATABASE() AND table_name='token' AND index_name='ix_token_owner'),
  'SELECT 1','ALTER TABLE token ADD INDEX ix_token_owner (userid,tablename)');
PREPARE stmt FROM @ddl;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
SET @ddl=IF(EXISTS(SELECT 1 FROM information_schema.statistics
  WHERE table_schema=DATABASE() AND table_name='xiaochixinxi' AND index_name='ix_dish_showcase'),
  'SELECT 1','ALTER TABLE xiaochixinxi ADD INDEX ix_dish_showcase (showcaseorder)');
PREPARE stmt FROM @ddl;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
