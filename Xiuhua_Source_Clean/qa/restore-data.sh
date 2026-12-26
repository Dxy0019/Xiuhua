#!/bin/sh
# Read by acceptance.cjs over stdin in the transient database container only.
set -eu
umask 077
export MYSQL_PWD="$MYSQL_ROOT_PASSWORD"
case "$1" in *[!a-z0-9]*) exit 1 ;; esac
printf '%s\n' "$1" | grep -Eq '^xhqa[0-9a-f]{12}$'
case "$2" in ''|0*|*[!0-9]*) exit 1 ;; esac
test "$MYSQL_DATABASE" = xiuhua
test "$MYSQL_USER" = restaurant
grep -q ' /var/lib/mysql tmpfs ' /proc/mounts
target="restore$1"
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
# Tag one row only after verifying the restored bytes. A menu response from the
# original QA schema would still be successful, but cannot contain this price.
db "$target" -e "UPDATE dishes SET price=price+0.01 WHERE id=$2;
  SELECT COUNT(*) FROM information_schema.tables WHERE table_schema=DATABASE();
  SELECT COUNT(*) FROM orders;
  SELECT price FROM dishes WHERE id=$2;"
db -e "GRANT SELECT ON $target.* TO '$MYSQL_USER'@'%'"
