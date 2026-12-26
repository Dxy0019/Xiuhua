-- Apply only to a restored V20 copy or a new isolated build. Never run with --force.
-- The old database remains the rollback target. MySQL 5.7 DDL commits implicitly.
SET NAMES utf8mb4;
CREATE TEMPORARY TABLE v21_guard (issue VARCHAR(80) PRIMARY KEY);
INSERT INTO v21_guard VALUES ('schema_conflict'),('cart_duplicates'),('wrong_baseline');
SELECT SUM(table_name IN ('yonghu','xiaochixinxi','xiaochileixing','mendianxinxi','storeup','yuyuexinxi')),
       SUM(table_name IN ('customers','dishes','dish_categories','restaurants','favorites','reservations'))
  INTO @old_count,@new_count FROM information_schema.tables WHERE table_schema=DATABASE() AND table_type='BASE TABLE';
INSERT INTO v21_guard SELECT 'schema_conflict'
 WHERE NOT ((@old_count=6 AND @new_count=0) OR (@new_count=6 AND @old_count=0));
INSERT INTO v21_guard SELECT 'wrong_baseline' WHERE DATABASE()='jspmh50w9' OR
 (SELECT COUNT(*) FROM information_schema.tables WHERE table_schema=DATABASE()
    AND table_name IN ('xiuhua_orders','xiuhua_stock','xiuhua_financial_events','cart'))<>4;
INSERT INTO v21_guard SELECT 'cart_duplicates' FROM cart WHERE tablename IS NOT NULL
 GROUP BY userid,tablename,goodid HAVING COUNT(*)>1 LIMIT 1;

SET @ddl=IF(@old_count=6,
 'RENAME TABLE yonghu TO customers, xiaochixinxi TO dishes, xiaochileixing TO dish_categories,
  mendianxinxi TO restaurants, storeup TO favorites, yuyuexinxi TO reservations','SELECT 1');
PREPARE stmt FROM @ddl;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @ddl=IF(EXISTS(SELECT 1 FROM information_schema.statistics WHERE table_schema=DATABASE()
 AND table_name='cart' AND index_name='ix_cart_customer_dish' AND non_unique=0),'SELECT 1',
 'ALTER TABLE cart DROP INDEX ix_cart_customer_dish, ADD UNIQUE KEY ix_cart_customer_dish(userid,tablename,goodid)');
PREPARE stmt FROM @ddl;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- These sample comment modules have no live consumers. Never discard historical rows.
SET @ddl=IF(EXISTS(SELECT 1 FROM information_schema.tables WHERE table_schema=DATABASE()
 AND table_name='discussxiaochixinxi'),'SELECT COUNT(*) INTO @legacy_rows FROM discussxiaochixinxi','SET @legacy_rows=1');
PREPARE stmt FROM @ddl;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
SET @ddl=IF(@legacy_rows=0,'DROP TABLE discussxiaochixinxi','SELECT 1');
PREPARE stmt FROM @ddl;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
SET @ddl=IF(EXISTS(SELECT 1 FROM information_schema.tables WHERE table_schema=DATABASE()
 AND table_name='discussmendianxinxi'),'SELECT COUNT(*) INTO @legacy_rows FROM discussmendianxinxi','SET @legacy_rows=1');
PREPARE stmt FROM @ddl;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
SET @ddl=IF(@legacy_rows=0,'DROP TABLE discussmendianxinxi','SELECT 1');
PREPARE stmt FROM @ddl;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

CREATE TABLE IF NOT EXISTS xiuhua_schema_history (
 version_no INT NOT NULL PRIMARY KEY, applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;
START TRANSACTION;
-- Port former browser-only fallback weights once. Respect every subsequent edit, including removal.
UPDATE dishes SET portiontext=CASE xiaochimingcheng
  WHEN '黄瓜拌腐竹' THEN '300 г'
  WHEN '红油耳丝' THEN '300 г'
  WHEN '凉拌木耳' THEN '300 г'
  WHEN '宫爆鸡丁' THEN '550 г'
  WHEN '辣子鸡' THEN '350 г'
  WHEN '小炒鸡' THEN '450 г'
  WHEN '大盘鸡' THEN '900 г'
  WHEN '蔬菜鸡片' THEN '450 г'
  WHEN '糖醋鸡柳' THEN '350 г'
  WHEN '鱼香肉丝' THEN '400 г'
  WHEN '木须肉' THEN '450 г'
  WHEN '咕咾肉' THEN '450 г'
  WHEN '锅包肉' THEN '450 г'
  WHEN '糖醋排骨' THEN '350 г'
  WHEN '回锅肉' THEN '400 г'
  WHEN '黑椒牛柳' THEN '450 г'
  WHEN '葱爆牛肉' THEN '350 г'
  WHEN '蚝油牛肉' THEN '350 г'
  WHEN '干锅牛肉' THEN '350 г'
  WHEN '干煸牛肉' THEN '300 г'
  WHEN '干煸肥肠' THEN '300 г'
  WHEN '毛血旺' THEN '1500 г'
  WHEN '土豆烧牛肉' THEN '400 г'
  WHEN '糖醋鱼块（苏达克）' THEN '650 г'
  WHEN '葱爆羊肉' THEN '500 г'
  WHEN '干锅香辣虾' THEN '600 г'
  WHEN '西芹大虾' THEN '300 г'
  WHEN '腰果三鲜' THEN '400 г'
  WHEN '韭菜炒鸡蛋' THEN '350 г'
  WHEN '红烧茄子' THEN '400 г'
  WHEN '鱼香茄子' THEN '350 г'
  WHEN '风味茄子' THEN '350 г'
  WHEN '干锅花菜' THEN '450 г'
  WHEN '干锅包菜' THEN '450 г'
  WHEN '家常豆腐' THEN '450 г'
  WHEN '麻婆豆腐' THEN '600 г'
  WHEN '西湖牛肉羹' THEN '350 г'
  WHEN '紫菜蛋花汤' THEN '350 г'
  WHEN '酸辣汤' THEN '350 г'
  WHEN '排骨汤' THEN '1700 г'
  WHEN '丸子汤' THEN '350 г'
  WHEN '蔬菜乌冬面' THEN '450 г'
  WHEN '鸡肉乌冬面' THEN '450 г'
  WHEN '猪肉乌冬面' THEN '450 г'
  WHEN '牛肉乌冬面' THEN '450 г'
  WHEN '蔬菜沙河粉' THEN '450 г'
  WHEN '鸡肉沙河粉' THEN '450 г'
  WHEN '猪肉沙河粉' THEN '450 г'
  WHEN '牛肉沙河粉' THEN '450 г'
  WHEN '蔬菜鸡蛋面' THEN '550 г'
  WHEN '鸡肉鸡蛋面' THEN '550 г'
  WHEN '葱油饼（1个）' THEN '50 г'
  WHEN '猪肉水饺（18个）' THEN '300 г'
  WHEN '牛肉水饺（18个）' THEN '300 г'
  WHEN '猪肉煎饺（18个）' THEN '300 г'
  WHEN '牛肉煎饺（18个）' THEN '300 г'
  WHEN '脆炸香蕉' THEN '450 г'
  WHEN '拔丝苹果' THEN '450 г'
  WHEN '拔丝香蕉' THEN '450 г'
  ELSE portiontext END
WHERE showcaseorder IS NOT NULL AND COALESCE(TRIM(portiontext),'')=''
 AND NOT EXISTS (SELECT 1 FROM xiuhua_schema_history WHERE version_no=21);
INSERT IGNORE INTO xiuhua_schema_history(version_no) VALUES (21);
COMMIT;
DROP TEMPORARY TABLE v21_guard;
