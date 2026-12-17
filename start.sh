#!/usr/bin/env bash
set -Eeuo pipefail
cd "$(dirname "$0")"

# MEYYMELL dependency guard.
# Tujuan:
# - install hanya saat package berubah / node_modules belum lengkap
# - paksa optional Firestore ikut terpasang
# - auto-repair tree yang putus seperti google-gax/fallback
# - tetap menyimpan node_modules pada restart normal agar startup cepat

STAMP_FILE=".meymell-deps.sha256"

calc_dep_hash() {
  if [ -f package-lock.json ]; then
    cat package.json package-lock.json | sha256sum | awk '{print $1}'
  else
    sha256sum package.json | awk '{print $1}'
  fi
}

verify_runtime_deps() {
  node - <<'NODE' >/dev/null 2>&1
const { createRequire } = require('node:module')
const req = createRequire(process.cwd() + '/dependency-check.cjs')
for (const id of [
  '@kxafunc/xbails',
  'firebase-admin/app',
  'firebase-admin/firestore',
  '@google-cloud/firestore',
  'google-gax/fallback'
]) {
  req.resolve(id)
}
NODE
}

CURRENT_HASH="$(calc_dep_hash)"
SAVED_HASH=""
[ -f "$STAMP_FILE" ] && SAVED_HASH="$(cat "$STAMP_FILE" 2>/dev/null || true)"

NEED_INSTALL=0
REPAIR_INSTALL=0

if [ ! -d node_modules ]; then
  NEED_INSTALL=1
  echo "[BOOT] node_modules belum ada -> install dependency"
elif [ "$CURRENT_HASH" != "$SAVED_HASH" ]; then
  NEED_INSTALL=1
  echo "[BOOT] package dependency berubah -> sync dependency"
elif ! verify_runtime_deps; then
  NEED_INSTALL=1
  REPAIR_INSTALL=1
  echo "[BOOT] dependency runtime tidak lengkap -> AUTO REPAIR"
else
  echo "[BOOT] Dependencies ready -> SKIP npm install"
fi

if [ "$NEED_INSTALL" -eq 1 ]; then
  if [ "$REPAIR_INSTALL" -eq 1 ]; then
    # Hanya bersihkan dependency yang berkaitan dengan error ini.
    # Data/session userbot dan WA tidak disentuh.
    rm -rf \
      node_modules/@kxafunc/xbails \
      node_modules/firebase-admin \
      node_modules/@google-cloud/firestore \
      node_modules/google-gax 2>/dev/null || true
  fi

  echo "[BOOT] Installing production + optional dependencies..."
  # Gunakan npm install agar lockfile lama otomatis disinkronkan dengan
  # versi dependency yang sudah dipin di package.json.
  npm install --omit=dev --include=optional --no-audit --no-fund

  if ! verify_runtime_deps; then
    echo "[BOOT] dependency verify gagal -> clean repair sekali"
    rm -rf \
      node_modules/@kxafunc/xbails \
      node_modules/firebase-admin \
      node_modules/@google-cloud/firestore \
      node_modules/google-gax 2>/dev/null || true
    npm install --omit=dev --include=optional --no-audit --no-fund
  fi

  if ! verify_runtime_deps; then
    echo "[BOOT] ERROR: dependency masih tidak lengkap setelah repair"
    echo "[BOOT] Cek versi Node dengan: node -v"
    exit 1
  fi

  CURRENT_HASH="$(calc_dep_hash)"
  printf '%s\n' "$CURRENT_HASH" > "$STAMP_FILE"
  echo "[BOOT] Dependencies install/repair SUCCESS"
fi

NODE_HEAP_MB="${USERBOT_NODE_HEAP_MB:-}"
if [ -z "$NODE_HEAP_MB" ] && [ -f .env ]; then
  NODE_HEAP_MB="$(awk -F= '
    /^[[:space:]]*USERBOT_NODE_HEAP_MB[[:space:]]*=/ {
      v=$0; sub(/^[^=]*=/, "", v); gsub(/^[[:space:]"'"'"']+|[[:space:]"'"'"']+$/, "", v); print v; exit
    }
  ' .env 2>/dev/null || true)"
fi
NODE_HEAP_MB="${NODE_HEAP_MB:-6144}"
case "$NODE_HEAP_MB" in
  ''|*[!0-9]*) NODE_HEAP_MB=6144 ;;
esac
if [ "$NODE_HEAP_MB" -lt 2048 ]; then NODE_HEAP_MB=2048; fi
if [ "$NODE_HEAP_MB" -gt 16384 ]; then NODE_HEAP_MB=16384; fi
export NODE_OPTIONS="${NODE_OPTIONS:-} --max-old-space-size=${NODE_HEAP_MB}"

echo "[BOOT] Node=$(node -v) npm=$(npm -v)"
echo "[BOOT] Node heap limit=${NODE_HEAP_MB} MB"
echo "[BOOT] Starting repouserbot..."
exec npm start
