# Perbaikan v4 — CFD & Tagall

## 1. Alasan gagal CFD sekarang lengkap
- Penyebab: daftar kegagalan hanya menyimpan 30 terakhir dan laporan hanya menampilkan 25 baris, jadi 60+ gagal tampak "25".
- Sekarang semua kegagalan disimpan (maks 500, atur `BROADCAST_MAX_FAILURES`) dan semuanya tampil.
- Laporan dikelompokkan per penyebab: tabel "PENYEBAB GAGAL" (jumlah + penjelasan Indonesia), lalu satu bagian lipat per penyebab berisi daftar target.
- Tampilan progres CFD tidak diubah.
- Batas tampil per laporan: `BROADCAST_FAIL_DISPLAY` (default 150 target).

## 2. Kenapa banyak CHAT_WRITE_FORBIDDEN / CHAT_SEND_INLINE_FORBIDDEN
- `CHAT_WRITE_FORBIDDEN`: akun tidak boleh mengirim di group itu (group dikunci khusus admin, akun dibisukan/dibatasi/di-banned). Bukan bug kode.
- `CHAT_SEND_INLINE_FORBIDDEN`: sumber CFD adalah pesan rich "via @bot". Meneruskan pesan via bot ditolak group yang melarang inline bot.
- Perbaikan agar tidak terus gagal:
  - Target yang terbukti tidak bisa dikirimi dicatat dan dilewati otomatis di CFD berikutnya (72 jam, `BROADCAST_UNSENDABLE_TTL_HOURS`).
  - Group yang jelas read-only untuk akun (izin default melarang kirim dan akun bukan admin) dilewati sejak awal (`BROADCAST_PREFLIGHT_PERMS=false` untuk mematikan).
  - `CHAT_SEND_INLINE_FORBIDDEN` hanya dilewati kalau sumbernya pesan rich via bot (kalau sumber teks/foto biasa, tetap dicoba).
  - Command baru: `.cfdskip` (lihat daftar) dan `.cfdskip reset` (kosongkan).
- Baris "Dilewati Otomatis" muncul di laporan.

## 3. Tagall tanpa admin
- Penyebab error "USERBOT_HARUS_JADI_ADMIN_GROUP": `.tagall` dan `.stoptag` memanggil pemeriksaan admin. Pemeriksaan itu dihapus untuk tagall (seperti Celine Veyra V260).
- Telegram hanya memberi ±200 member bagi akun non-admin. Seperti V260, pencarian a-z dan 0-9 digabung supaya member yang terbaca jauh lebih banyak.
- Kalau daftar member disembunyikan Telegram, member diambil dari yang pernah chat (riwayat 1500 pesan terakhir).
- Kalau tetap tidak ada member yang terbaca, bot mengirim pesan pendek penjelasan. Sebelumnya diam saja.
- Satu batch gagal tidak lagi membatalkan seluruh tagall. FLOOD_WAIT ditunggu lalu dicoba lagi. Tagall berhenti hanya kalau akun memang tidak boleh kirim di group itu.
