#!/usr/bin/env bash
set -euo pipefail
umask 077

export PATH=/usr/local/bin:/usr/bin:/bin:$PATH

BACKUP="$HOME/backups/sniper-hub"
DATE=$(date +%F_%H-%M-%S)
TMP=$(mktemp -d)

trap 'rm -rf "$TMP"' EXIT

mkdir -p "$BACKUP"

kubectl exec -n sniper-hub deployment/vaultwarden -- \
  /vaultwarden backup

kubectl exec -n sniper-hub deployment/vaultwarden -- \
  tar -czf - -C /data . > "$TMP/vaultwarden.tar.gz"

kubectl exec -n sniper-hub deployment/sniper-hub-backend -- \
  python -c '
import sqlite3, sys, os, tempfile
fd, path = tempfile.mkstemp()
os.close(fd)
try:
    with sqlite3.connect("/data/hub.db") as src:
        with sqlite3.connect(path) as dst:
            src.backup(dst)
    with open(path, "rb") as f:
        sys.stdout.buffer.write(f.read())
finally:
    os.unlink(path)
' > "$TMP/hub.db"

tar -czf "$BACKUP/.sniper-hub-$DATE.tmp" -C "$TMP" .
mv "$BACKUP/.sniper-hub-$DATE.tmp" \
   "$BACKUP/sniper-hub-$DATE.tar.gz"

find "$BACKUP" -name 'sniper-hub-*.tar.gz' \
  -type f -mtime +30 -delete

echo "$(date): Backup completed"
