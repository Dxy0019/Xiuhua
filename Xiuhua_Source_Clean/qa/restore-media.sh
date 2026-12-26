#!/bin/sh
# Only the QA volume and QA web container's writable layer are touched.
set -eu
umask 077
case "$1" in *[!a-z0-9]*) exit 1 ;; esac
printf '%s\n' "$1" | grep -Eq '^xhqa[0-9a-f]{12}$'
case "$2" in ''|0*|*[!0-9]*) exit 1 ;; esac
test "$XIUHUA_ENV" = qa
test "$XIUHUA_MEDIA_DIR" = /var/lib/xiuhua-media
test -d "$XIUHUA_MEDIA_DIR"
app=/usr/local/tomcat/webapps/xiuhua
config="$app/WEB-INF/classes/config.properties"
envfile=/usr/local/tomcat/bin/setenv.sh
destination="$XIUHUA_MEDIA_DIR/restore$1"
fixture="dish-$2.png"
test ! -e "$envfile"
test ! -e "$destination"
test ! -e "$XIUHUA_MEDIA_DIR/$fixture"
test ! -e "$XIUHUA_MEDIA_DIR/dish-$2.jpg"
test "$(grep -c '^jdbc_url=' "$config")" -eq 1
grep -q '^jdbc_url=jdbc:mysql://database:3306/xiuhua?' "$config"
work=$(mktemp -d)
cd "$work"
# The dish endpoint has no static fallback. Only the restored directory will
# contain this synthetic dish image when Tomcat is restarted.
cp "$app/front/assets/site-images/logo.png" "$XIUHUA_MEDIA_DIR/$fixture"
sha256sum "$XIUHUA_MEDIA_DIR/$fixture" | cut -d' ' -f1
mkdir restored
tar -cf media.tar -C "$XIUHUA_MEDIA_DIR" .
tar -cf upload.tar -C "$app/upload" .
for kind in media upload; do
  src="$XIUHUA_MEDIA_DIR"
  if [ "$kind" = upload ]; then src="$app/upload"; fi
  mkdir "restored/$kind"
  tar -xf "$kind.tar" -C "restored/$kind"
  # Compare regular files, preserving spaces in filenames. Ignore timestamps.
  diff -qr --no-dereference "$src" "restored/$kind" >/dev/null
done
test -s "restored/media/$fixture"
find restored -type f | wc -l
mv "$XIUHUA_MEDIA_DIR/$fixture" original.png
mv restored/media "$destination"
# Keep the original /upload copy in the disposable container, outside the WAR.
mv "$app/upload" "$work/upload-original"
mv restored/upload "$app/upload"
printf "export XIUHUA_MEDIA_DIR='%s'\n" "$destination" > "$envfile"
sed -i "/^jdbc_url=/s|/xiuhua?|/restore$1?|" "$config"
grep -q "^jdbc_url=jdbc:mysql://database:3306/restore$1?" "$config"
