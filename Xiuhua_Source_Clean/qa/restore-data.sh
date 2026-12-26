#!/bin/sh
# Read by acceptance.cjs over stdin in the transient database container only.
set -eu
umask 077
export MYSQL_PWD="$MYSQL_ROOT_PASSWORD"
target="qa_restore_$1"
test "$MYSQL_DATABASE" = "jspmh50w9"
work=$(mktemp -d)
cd "$work"
# The parent removes this entire disposable container after the drill.
db() { mysql -uroot --default-character-set=utf8mb4 -N -B "$@"; }
dump() {
  mysqldump -uroot --single-transaction --skip-comments --order-by-primary \
    --set-gtid-purged=OFF --default-character-set=utf8mb4 --hex-blob "$1"
}
test "$(db "$MYSQL_DATABASE" -e "SELECT COUNT(*) FROM users WHERE username='qaowner'")" -eq 1
test "$(db "$MYSQL_DATABASE" -e "SELECT COUNT(*) FROM orders")" -gt 0
dump "$MYSQL_DATABASE" > before.sql
test -s before.sql
sha256sum before.sql > before.sha256
# No IF NOT EXISTS: abort even in this isolated container if a target exists.
db -e "CREATE DATABASE $target DEFAULT CHARACTER SET utf8 COLLATE utf8_general_ci"
test -z "$(db "$target" -e 'SHOW TABLES')"
sha256sum -c before.sha256 >/dev/null
db "$target" < before.sql
dump "$target" > after.sql
test "$(sha256sum < before.sql)" = "$(sha256sum < after.sql)"
db "$target" -e 'SELECT COUNT(*) FROM information_schema.tables WHERE table_schema=DATABASE(); SELECT COUNT(*) FROM orders;'
