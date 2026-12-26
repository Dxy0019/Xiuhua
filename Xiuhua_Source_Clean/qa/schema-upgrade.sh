#!/bin/sh
# Invoked by qa/suite.cjs only after verifying the project namespace, private network and tmpfs.
set -eu
umask 077
test "$MYSQL_DATABASE" = xiuhua
printf '%s\n' "$1" | grep -Eq '^xhqa[0-9a-f]{12}$'
grep -q ' /var/lib/mysql tmpfs ' /proc/mounts
export MYSQL_PWD="$MYSQL_ROOT_PASSWORD"
db() { mysql -uroot --default-character-set=utf8mb4 -N -B "$@"; }
dump() {
  mysqldump -uroot --single-transaction --skip-comments --order-by-primary \
    --set-gtid-purged=OFF --default-character-set=utf8mb4 --hex-blob "$1"
}
cd "$(mktemp -d)"
# Reconstruct a synthetic pre-upgrade database using only the image's read-only fixtures.
db -e 'CREATE DATABASE jspmh50w9 DEFAULT CHARACTER SET utf8 COLLATE utf8_general_ci'
for file in /docker-entrypoint-initdb.d/0*.sql; do
  db jspmh50w9 < "$file" >/dev/null
done
db jspmh50w9 -e "INSERT INTO yonghu(id,gerenzhanghao,mima,xingming,money)
  VALUES (819,'qaSchema','','qaSchema',31.25);
  INSERT INTO cart(userid,goodid,buynumber,price)
  SELECT 819,id,3,price FROM xiaochixinxi WHERE showcaseorder=1;
  INSERT INTO xiuhua_stock(dish_id,available) SELECT goodid,8 FROM cart WHERE userid=819;"
dump jspmh50w9 > v20.sql
db -e 'CREATE DATABASE qa_candidate DEFAULT CHARACTER SET utf8 COLLATE utf8_general_ci'
db qa_candidate < v20.sql
migration=/docker-entrypoint-initdb.d/10-V21_domain_schema.sql
# Reject a duplicate without deleting either row or renaming any table.
db qa_candidate -e 'INSERT INTO cart(userid,goodid,buynumber,price) SELECT userid,goodid,buynumber,price FROM cart WHERE userid=819'
if db qa_candidate < "$migration" >guard.log 2>&1; then exit 1; fi
grep -q 'cart_duplicates' guard.log
test "$(db qa_candidate -e 'SELECT COUNT(*) FROM cart WHERE userid=819')" = 2
test "$(db qa_candidate -e 'SELECT money FROM yonghu WHERE id=819')" = 31.25
db qa_candidate -e 'DELETE FROM cart WHERE userid=819 ORDER BY id DESC LIMIT 1'
db qa_candidate < "$migration" >/dev/null
test "$(db qa_candidate -e 'SELECT COUNT(*) FROM dishes WHERE showcaseorder IS NOT NULL')" = "$(db jspmh50w9 -e 'SELECT COUNT(*) FROM xiaochixinxi WHERE showcaseorder IS NOT NULL')"
test "$(db qa_candidate -e 'SELECT money FROM customers WHERE id=819')" = 31.25
test "$(db qa_candidate -e 'SELECT COUNT(*) FROM cart c JOIN dishes d ON c.goodid=d.id JOIN xiuhua_stock s ON s.dish_id=d.id WHERE c.userid=819 AND c.buynumber=3 AND c.price=d.price AND s.available=8')" = 1
test "$(db qa_candidate -e "SELECT COUNT(*) FROM information_schema.key_column_usage WHERE table_schema=DATABASE() AND constraint_name='fk_stock_dish' AND referenced_table_name='dishes'")" = 1
test "$(db qa_candidate -e 'SELECT portiontext FROM dishes WHERE showcaseorder=1')" = '300 г'
db qa_candidate -e 'UPDATE dishes SET portiontext=NULL WHERE showcaseorder=1'
db qa_candidate < "$migration" >/dev/null
test "$(db qa_candidate -e 'SELECT portiontext IS NULL FROM dishes WHERE showcaseorder=1')" = 1
# Rollback is a switch to an untouched original or restored pre-cutover backup.
db -e 'CREATE DATABASE qa_rollback DEFAULT CHARACTER SET utf8 COLLATE utf8_general_ci'
db qa_rollback < v20.sql
dump qa_rollback > rollback.sql
dump jspmh50w9 > original.sql
test "$(sha256sum < v20.sql)" = "$(sha256sum < rollback.sql)"
test "$(sha256sum < v20.sql)" = "$(sha256sum < original.sql)"
echo "PASS V20 -> V21 restore, duplicate guard, data, FK, weights, repeat and rollback"
