#!/bin/sh
# Only the QA volume and QA web container's writable layer are touched.
set -eu
umask 077
test "$XIUHUA_MEDIA_DIR" = /var/lib/xiuhua-media
test -d "$XIUHUA_MEDIA_DIR"
app=/usr/local/tomcat/webapps/xiuhua
work=$(mktemp -d)
# Make even an otherwise empty QA media volume testable.
mkdir "$XIUHUA_MEDIA_DIR/qa-restore-fixture"
cp "$app/front/assets/site-images/logo.png" "$XIUHUA_MEDIA_DIR/qa-restore-fixture/logo.png"
cd "$work"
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
test -s restored/media/qa-restore-fixture/logo.png
find restored -type f | wc -l
