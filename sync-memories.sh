#!/bin/bash
# Hourly Git sync for the memory directory.
# Schedule via cron, e.g.:  0 * * * * /path/to/sync-memories.sh
#
# The memory directory must be a git repo with a configured remote ("main" branch).

MEMORY_DIR="${MEMORY_DIR:-/var/www/mcp-memory/memory}"
LOG_FILE="${LOG_FILE:-/var/www/mcp-memory/sync.log}"

cd "$MEMORY_DIR" || exit 1

echo "[$(date)] Starting sync..." >> "$LOG_FILE"

# Pull remote changes first
git pull origin main >> "$LOG_FILE" 2>&1 || echo "First sync, initializing remote..." >> "$LOG_FILE"

# Commit and push local changes, if any
if ! git diff-index --quiet HEAD --; then
  git add -A
  git commit -m "auto-sync: $(date '+%Y-%m-%d %H:%M:%S')" >> "$LOG_FILE" 2>&1
  git push origin main >> "$LOG_FILE" 2>&1 || echo "No remote configured yet" >> "$LOG_FILE"
  echo "[$(date)] Sync completed with changes" >> "$LOG_FILE"
else
  echo "[$(date)] No changes to sync" >> "$LOG_FILE"
fi
