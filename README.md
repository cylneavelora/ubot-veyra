# SC USERBOT CELINE — Fresh Install

Arsip ini berisi **source operasional**, tanpa session akun, data pengguna, cache login, token bot, atau backup lama. Folder `PyroUbot/modules/` disalin **apa adanya** tanpa mengubah satupun filenya.

## Cara pasang (Node.js 20+ / Pterodactyl)

1. Ekstrak ZIP ke direktori root server. Pastikan `package.json`, `start.sh`, `PyroUbot/`, `data/`, dan `storage/` berada di root yang sama.
2. Salin `.env.example` menjadi `.env` (di panel buat/edit file `.env`).
3. Isi **API_ID**, **API_HASH**, **BOT_TOKEN**, dan **OWNER_ID** dengan identitas yang benar. Isi variabel opsional hanya sesuai fitur yang digunakan. Nilai dari pemilik lama **tidak** disertakan.
4. Pada startup command jalankan `bash start.sh`. Script memasang npm dependencies saat pertama jalan atau saat ada perubahan dependensi, lalu menjalankan userbot.
5. `/start` ke bot kontrol, kemudian login userbot via alur bot yang tersedia. Semua akun dan role pengguna dimulai kosong.

Untuk cek syntax tanpa menjalankan koneksi Telegram: `npm run check`.
Untuk memantau kesiapan konfigurasi: `npm run health` (bergantung pada environment).

## Alur boot

`start.sh` -> pemeriksaan/install dependencies -> `npm start` -> `PyroUbot/__main__.js` -> validasi `.env` -> inisialisasi Firebase (nonaktif secara default) -> database JSON lokal -> loader `PyroUbot/modules/` -> akses owner/role -> bot kontrol Telegram -> reconnect userbot tersimpan -> watchers.

- **Data:** `data/userbot-db.json` menyimpan userbot dan session baru; `data/access-roles.json` menyimpan akses/role baru; JSON module lain berisi konfigurasi/data masing-masing fitur.
- **Kode:** `PyroUbot/core/` berisi manajemen userbot, control bot, rich UI, database, integrasi Firebase dan access manager.
- **Fitur:** `PyroUbot/modules/` tidak disentuh dan tetap dimuat otomatis oleh loader.
- **Media dasar:** `storage/` sengaja dipertahankan untuk template font/gambar yang mungkin dipakai fitur.
- **Backup remote:** Set `FIREBASE_SYNC_ENABLED=true` **hanya** setelah menggunakan proyek Firebase baru dan kredensial baru; project Firebase lama bisa memulihkan session lama. Jangan kirim file service account ke publik.

## Catatan penting

- Ini instalasi **fresh**, bukan migrasi. Session Telegram/WhatsApp lama, riwayat, akses reseller/admin, aturan chat, dan konfigurasi layanan lama harus disetel ulang.
- `OWNER_ID` baru mengontrol notifikasi/arsip dari control bot. Folder `modules` tidak diedit sesuai permintaan, sehingga kemungkinan referensi owner lama, credential atau cache di dalam modul masih perlu diaudit terpisah sebelum distribusi publik.
- Tidak ada proses patch otomatis terhadap file `PyroUbot/modules/` saat startup. Perubahan fitur dilakukan manual, kemudian restart / hot reload sesuai loader.
- Backup `data/*.json.bak` yang terbentuk setelah runtime adalah backup terbaru, bukan data pemilik sebelumnya.

Lihat `HASIL-PEMBERSIHAN.md` untuk daftar perubahan dan batas pengujian.

## Guest Mode & ganti nama saat dijual

Baca `GUEST-MODE-FINAL.md`. Semua opsi nama, tombol developer/channel, audio dan media Help sekarang di `.env`. Aktifkan **Guest Mode** bot di BotFather. Guest hanya berfungsi setelah pemicu @mention; command/aksi module yang mengirim langsung dari client tidak otomatis berubah tanpa mengedit module.
