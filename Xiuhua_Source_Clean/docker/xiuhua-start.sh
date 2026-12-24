#!/bin/sh
# Xiuhua V5 - preserve admin uploads on host; only seed missing bundled photos.
set -eu
UPLOAD_DIR=/usr/local/tomcat/webapps/xiuhua/upload
DEFAULT_DIR=/opt/xiuhua-default-uploads
mkdir -p "$UPLOAD_DIR"
if [ -d "$DEFAULT_DIR" ]; then
  cp -a -n "$DEFAULT_DIR/." "$UPLOAD_DIR/"
fi
exec /usr/local/tomcat/bin/catalina.sh run
