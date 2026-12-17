#!/usr/bin/env bash
set -e
if command -v node >/dev/null 2>&1; then
  echo "Node.js already installed: $(node -v)"
  exit 0
fi
echo "Node.js is not installed. Use a Pterodactyl Node.js 20+ egg/image, then run: bash start.sh"
exit 1
