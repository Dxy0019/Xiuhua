-- Add an optional translation while preserving existing category names and references.
SET @ddl = IF(EXISTS(
  SELECT 1 FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'xiaochileixing' AND COLUMN_NAME = 'russianname'
), 'SELECT 1', 'ALTER TABLE xiaochileixing ADD COLUMN russianname VARCHAR(200) NULL');
PREPARE stmt FROM @ddl;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

UPDATE xiaochileixing AS category
JOIN (
  SELECT xiaochileixing, MIN(TRIM(russiancategory)) AS russianname
  FROM xiaochixinxi
  WHERE russiancategory IS NOT NULL AND TRIM(russiancategory) <> ''
  GROUP BY xiaochileixing
  HAVING COUNT(DISTINCT TRIM(russiancategory)) = 1
) AS dish ON dish.xiaochileixing = category.xiaochileixing
SET category.russianname = dish.russianname
WHERE category.russianname IS NULL;
