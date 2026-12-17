PERBAIKAN KRITIS — Role tidak boleh hilang otomatis
====================================================

File penting:
- PyroUbot/core/access-manager.js  (FIX UTAMA ROLE)
- PyroUbot/core/database/__init__.js
- PyroUbot/modules/broadcast.js
- PyroUbot/core/userbot-manager.js

Apa yang diperbaiki (role):
1. Cache memori + backup file .bak — role tidak hilang jika JSON corrupt.
2. Write kosong DIBLOKIR — tidak boleh menimpa role yang ada.
3. Mongo TIDAK pernah di-push jika users kosong (cegah wipe backup).
4. Backup per-user di Mongo (access_roles / user:<id>) selain dokumen main.
5. Hydrate: panel baru restore dari Mongo + per-user docs.
6. pruneExpired = SOFT saja (tidak delete data) — hapus hanya lewat del* manual.
7. Role permanent didukung (durationMs=0 / source permanent).
8. Minimum durasi 1 menit (cegah typo yang bikin role "hilang" dalam 1 detik).

Syarat ganti server:
- MONGODB_URI di .env HARUS SAMA dengan server lama.
- Setelah extract + restart, cek log: [access] hydrate ...

CFD progress: 1 pesan di-edit (bukan pesan plain kedua).
