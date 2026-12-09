#!/bin/sh
# Nightly pg_dump of the database into /backups, keeping BACKUP_RETENTION_DAYS days.
#   backup.sh        run forever: one backup a day at BACKUP_HOUR (and at start if none is recent)
#   backup.sh now    take one backup and exit
# Connection comes from the standard PGHOST/PGUSER/PGPASSWORD/PGDATABASE variables.
set -eu

BACKUP_DIR=/backups
BACKUP_HOUR=${BACKUP_HOUR:-2}
BACKUP_RETENTION_DAYS=${BACKUP_RETENTION_DAYS:-14}

take_backup() {
  file="$BACKUP_DIR/db-$(date +%Y-%m-%d_%H%M%S).dump"
  echo "$(date '+%F %T') Tager backup: $file"
  if pg_dump --format=custom --file="$file.partial"; then
    mv "$file.partial" "$file"
    echo "$(date '+%F %T') Backup færdig ($(du -h "$file" | cut -f1))."
  else
    rm -f "$file.partial"
    echo "$(date '+%F %T') FEJL: backup mislykkedes." >&2
    return 1
  fi
  # Delete backups older than the retention period.
  find "$BACKUP_DIR" -name 'db-*.dump' -type f -mtime +"$BACKUP_RETENTION_DAYS" -print -delete
}

mkdir -p "$BACKUP_DIR"

if [ "${1:-}" = "now" ]; then
  take_backup
  exit $?
fi

until pg_isready --quiet; do sleep 2; done

# A fresh install (or one that was down at backup time) gets a backup right away.
if [ -z "$(find "$BACKUP_DIR" -name 'db-*.dump' -type f -mtime -1)" ]; then
  take_backup || true
fi

# Before today's backup hour, today's backup is still to come.
if [ "$(date +%H | sed 's/^0//')" -lt "$BACKUP_HOUR" ] 2>/dev/null; then last_day=""; else last_day=$(date +%F); fi
echo "Backup kører hver nat kl. $BACKUP_HOUR (TZ=${TZ:-UTC}) og gemmer $BACKUP_RETENTION_DAYS dage."
while true; do
  sleep 300
  today=$(date +%F)
  hour=$(date +%H | sed 's/^0//')
  if [ "$today" != "$last_day" ] && [ "${hour:-0}" -ge "$BACKUP_HOUR" ]; then
    take_backup || true
    last_day=$today
  fi
done
