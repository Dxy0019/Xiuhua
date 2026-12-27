-- Offline V21 copy only. Never use mysql --force. DDL commits implicitly.
-- Stop before ALTER on ambiguous or unknown names; correct them explicitly, never guess.
SET NAMES utf8mb4;
CREATE TEMPORARY TABLE v22_guard (issue VARCHAR(80) PRIMARY KEY);
INSERT INTO v22_guard VALUES ('wrong_baseline'),('duplicate_category'),('invalid_category'),
 ('unmatched_category'),('invalid_binding'),('invalid_constraints');
INSERT INTO v22_guard SELECT 'wrong_baseline' WHERE DATABASE()='jspmh50w9'
 OR NOT EXISTS (SELECT 1 FROM xiuhua_schema_history WHERE version_no=21);
INSERT INTO v22_guard SELECT 'invalid_category' FROM dish_categories
 WHERE COALESCE(TRIM(xiaochileixing),'')='' LIMIT 1;
INSERT INTO v22_guard SELECT 'duplicate_category' FROM dish_categories
 GROUP BY xiaochileixing HAVING COUNT(*)>1 LIMIT 1;
INSERT INTO v22_guard SELECT 'unmatched_category' FROM dishes d
 LEFT JOIN dish_categories c ON BINARY c.xiaochileixing=BINARY d.xiaochileixing
 WHERE c.id IS NULL LIMIT 1;

SET @ddl=IF(EXISTS(SELECT 1 FROM information_schema.statistics WHERE table_schema=DATABASE()
 AND table_name='dish_categories' AND index_name='uq_dish_categories_name'),'SELECT 1',
 'ALTER TABLE dish_categories ADD UNIQUE KEY uq_dish_categories_name (xiaochileixing)');
PREPARE stmt FROM @ddl;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @ddl=IF(EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema=DATABASE()
 AND table_name='dishes' AND column_name='category_id'),'SELECT 1',
 'ALTER TABLE dishes ADD COLUMN category_id BIGINT NULL');
PREPARE stmt FROM @ddl;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- Preserve all pre-existing IDs and both legacy display columns. Never reassign a populated ID.
UPDATE dishes d JOIN dish_categories c ON BINARY c.xiaochileixing=BINARY d.xiaochileixing
 SET d.category_id=c.id WHERE d.category_id IS NULL;
INSERT INTO v22_guard SELECT 'invalid_binding' FROM dishes d
 LEFT JOIN dish_categories c ON c.id=d.category_id
 WHERE c.id IS NULL OR BINARY c.xiaochileixing<>BINARY d.xiaochileixing LIMIT 1;

SET @ddl=IF(EXISTS(SELECT 1 FROM information_schema.referential_constraints
 WHERE constraint_schema=DATABASE() AND constraint_name='fk_dishes_category'),'SELECT 1',
 'ALTER TABLE dishes MODIFY COLUMN category_id BIGINT NOT NULL,
  ADD KEY ix_dishes_category_id (category_id),
  ADD CONSTRAINT fk_dishes_category FOREIGN KEY (category_id) REFERENCES dish_categories(id) ON DELETE RESTRICT');
PREPARE stmt FROM @ddl;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

INSERT INTO v22_guard SELECT 'invalid_constraints' WHERE
 NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema=DATABASE()
  AND table_name='dishes' AND column_name='category_id' AND is_nullable='NO')
 OR NOT EXISTS (SELECT 1 FROM information_schema.key_column_usage k
   JOIN information_schema.referential_constraints r
    ON r.constraint_schema=k.constraint_schema AND r.constraint_name=k.constraint_name
   WHERE k.table_schema=DATABASE() AND k.table_name='dishes' AND k.column_name='category_id'
    AND k.constraint_name='fk_dishes_category' AND k.referenced_table_name='dish_categories'
    AND k.referenced_column_name='id' AND r.delete_rule IN ('RESTRICT','NO ACTION'))
 OR NOT EXISTS (SELECT 1 FROM information_schema.statistics WHERE table_schema=DATABASE()
    AND table_name='dish_categories' AND index_name='uq_dish_categories_name'
    AND column_name='xiaochileixing' AND non_unique=0 AND sub_part IS NULL);
INSERT IGNORE INTO xiuhua_schema_history(version_no) VALUES (22);
DROP TEMPORARY TABLE v22_guard;
