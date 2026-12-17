# Perbaikan Veyra — AUTH_KEY_DUPLICATED, bot lemot, broadcast owner

## 1. Session terputus (406 AUTH_KEY_DUPLICATED) saat restart
Penyebab (`core/userbot-manager.js`):
- `startOne()` tidak punya kunci per-user. Restart (tombol bot), watchdog, dan startup
  bisa menjalankan 2 koneksi bersamaan dengan session yang sama → Telegram membalas 406.
- Reconnect terjadi instan setelah koneksi lama ditutup.
- 406 otomatis dianggap "session mati permanen" → session DIHAPUS (kelihatan di log:
  `PERMANENT_REMOVED`).

Perbaikan:
- Satu start/restart per user (`startLocks`); watchdog melewati user yang sedang start/restart.
- Jeda `USERBOT_CONNECT_GAP_MS` (default 4000 ms) antara tutup koneksi lama dan buka baru.
- `_shutdownClient` punya timeout per langkah (tidak hang).
- AUTH_KEY_DUPLICATED TIDAK menghapus session lagi: backoff 30s→60s→120s→240s→300s,
  owner/user diberi tahu sekali. Hanya AUTH_KEY_UNREGISTERED / SESSION_REVOKED /
  USER_DEACTIVATED yang menghapus session.
- Lease MongoDB (`instance_lock`): bila panel/server LAIN masih menjalankan userbot
  dengan Mongo yang sama, panel ini menunggu (maks 60 dtk) lalu menunda userbot
  alih-alih memicu 406. Matikan dengan `USERBOT_SINGLE_INSTANCE=0`.
  Lease dilepas otomatis saat shutdown normal.

## 2. Lemot / tidak respon setelah `addbl`
- `addbl` menunggu Mongo 2x di dalam handler. Bila Atlas lambat → command menggantung.
  Sekarang backup Mongo antrean debounce + timeout, tidak pernah ditunggu.
- Mongo punya cooldown konek (20 dtk) agar tidak memblok tiap panggilan saat offline.
- Command userbot dijalankan di latar belakang (dispatcher mtcute tidak tertahan).
- `broadcast-forward.json` di-cache berdasar mtime (tidak parse ulang tiap panggilan).

## 3. Bot kontrol tidak respon
- grammy `bot.start()` memproses update satu per satu; handler lama menahan semuanya.
  Middleware baru menjalankan handler tanpa menahan polling (tetap berurutan per chat).

## 4. Owner Panel → Broadcast User
Bug: panel menyuruh pakai `/broadcast`, padahal command yang ada hanya `/bc` →
broadcast tidak pernah terkirim. Loop kirim juga memblokir bot.
- `/broadcast` (alias `/bc`): reply pesan (forward) ATAU `/broadcast teks`.
- Berjalan di latar belakang, ada progress, `/bcstop` untuk batal, handle flood-wait 429.
- User yang memblokir bot ditandai & dilewati (aktif lagi otomatis bila /start).

## 5. Backup subscriber ke MongoDB
- Koleksi `control_subscribers`: dicatat saat user PERTAMA kali /start (`$setOnInsert`,
  firstStartedAt tidak pernah tertimpa).
- Saat boot: restore dari Mongo → JSON lokal, lalu data lokal + akun userbot tersimpan
  yang belum ada di Mongo didorong ke Mongo. Setelah ganti server user TIDAK perlu /start ulang.

## Variabel .env opsional
USERBOT_CONNECT_GAP_MS=4000
USERBOT_SINGLE_INSTANCE=1
USERBOT_LEASE_WAIT_MS=60000
BROADCAST_USER_DELAY_MS=60
BROADCAST_RETRY_BLOCKED=0
BOT_HANDLER_QUEUE_CAP_MS=90000
MONGO_CONNECT_COOLDOWN_MS=20000
