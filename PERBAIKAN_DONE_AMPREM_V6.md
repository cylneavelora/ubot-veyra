# Perbaikan v6 — .done, fallback HTML, .amprem

## 1. Teks HTML mentah (`<b>…</b>`) di hasil .done
- Penyebab: saat rich/inline gagal, fallback userbot memakai `replyText(basic, { parseMode: 'html' })`. mtcute tidak mengenal `parseMode`,
  jadi teks dikirim apa adanya dan tag HTML tampil mentah.
- Perbaikan (`core/userbot-manager.js`): fallback memakai `html()` mtcute, dengan pemeriksaan hasil parse. Kalau parse gagal/janggal,
  yang dikirim teks polos tanpa tag. Tag mentah tidak akan pernah tampil lagi.

## 2. .done reply foto + teks jadi satu Rich Message
- Penyebab fallback: foto dipasang lewat URL ImgBB (`<img src="https://…">`). Telegram menolak URL eksternal di rich inline, jadi seluruh kartu gagal lalu jatuh ke fallback.
- Perbaikan (`modules/done.js`): foto/video dari reply di-upload via Bot API (file_id) lalu dipasang `tg://photo?id=…` + payload `media`.
  Pola yang sama dengan .buildrich/.buildauto yang sudah jalan.
- Hasilnya satu kartu berisi foto, tabel detail pembelian, dan catatan/caption dari pesan yang di-reply.
- Label Bukti: `1 FOTO`, `1 FOTO + TEKS`, `1 VIDEO`, `PESAN TEKS`, `TANPA LAMPIRAN`.
- Kalau foto gagal diunggah, kartu tetap terkirim tanpa foto (baris Media menampilkan alasannya). Tidak lagi gagal total.
- Syarat: bot kontrol pernah di-/start oleh akun userbot (sama seperti buildrich).
- Dihapus: API key ImgBB yang tertanam di kode (tidak dipakai lagi).

## 3. .amprem — pola bot WA, tanpa .ampverify
- API baru: `https://am.zervida.my.id` (`/api/amprem/link` dan `/api/amprem/claim`). Host lama `am.neonode.my.id` mati (HTTP 530); nilai lama di `.env` diganti dan diabaikan otomatis kalau masih terisi.
- Alur: `.amprem email` → API kirim magic link ke email → tempel link "Sign in to Alight Creative" ke chat mana pun → bot mendeteksi link itu otomatis dan langsung klaim premium.
- Hook baru `registry.registerOwnText` menangkap teks biasa dari akun userbot sendiri (non-blocking).
- Banyak email sekaligus bisa. Link dicocokkan lewat email yang disebut di pesan, balasan ke pesan status, atau sesi terbaru di chat itu.
- Sesi berlaku 10 menit (`AM_PREMIUM_SESSION_MS`). `.batalkan` untuk membatalkan.
- `.ampverify`, `.amprem-verif`, `.ampremverif` dihapus. Cukup tempel link.
- Error server (530/5xx/timeout) tampil sebagai pesan ramah, bukan HTTP mentah.

## 4. Fix verify tidak respon + command `.amverify`
- Penyebab: `CommandRegistry.replaceWith()` tidak menyalin `ownTextHandlers` (dan `reset()` tidak mengosongkannya), sehingga hook auto-deteksi link hilang setelah modul dimuat. Sudah diperbaiki di `core/registry.js`.
- Baru: `.amverify <link>` (alias `.amverif`) — juga bisa reply ke pesan berisi link. Email opsional: `.amverify email@gmail.com <link>`; kalau kosong dipakai sesi `.amprem` terakhir.
- Tempel link otomatis tetap jalan.

## 5. v8 — Panduan .amprem + .amverify, tampilan rapi, emoji premium
- `.amprem` / `.amverify` tanpa argumen menampilkan panduan lengkap (3 langkah + tabel perintah), semua ikon memakai emoji premium bawaan script.
- Perintah resmi: `.amprem <email>`, `.amverify <link>`, `.amverify <email> <link>`, `.batalkan`. `.ampverify` / `.amprem-verif` tidak dipakai lagi.
- Semua kartu hasil (terkirim, aktif, gagal, sesi habis, email tidak valid) memakai emoji premium; fallback gagal = teks polos, tanpa tag HTML.

## 6. v9 — Perbaikan Claim Trial (Akses Trial)
- Penyebab trial jadi "permanen": status aktif dihitung dari `expiresAt`; nilai 0/kosong dianggap permanen. Kini trial dihitung terpisah (`resolveAccessState` di access-manager.js): masa berlaku = claim + 3 hari (diambil yang paling awal), TIDAK PERNAH permanen, data rusak/tanpa waktu dianggap habis. Berlaku di get/list/prune/hydrate Mongo.
- Role tampil **Akses Trial** (bukan Premium/Free Trial) di /start, /help, Access List, List Userbot, notifikasi owner.
- Peringatan otomatis saat sisa ≤ 24 jam (1x per user), dengan tombol Beli Akses Ubot.
- Setelah habis: userbot dihentikan, command diblokir langsung, notifikasi sekali (sebelumnya terulang tiap menit), wajib beli akses permanen.
- Claim 1x seumur hidup: dicek dari file claim DAN dari riwayat role trial.
- Panel owner: tombol **Data Akses Trial** (dan `/trials`) — daftar user claim, username, ID, role Akses Trial, status & sisa waktu, waktu claim/berakhir.

## 7. v10 — Fake Activity (fakegame/faketyping/fakerecord/fakestc/fakeupload/fakephoto)
- Mode `all` error/hang: sebelumnya tiap chat dikirim satu-per-satu (await) + 1 timer per chat tiap 2,2 detik (ratusan panggilan serentak → FLOOD, MaxListenersExceededWarning, pesan "Menghitung target…" menggantung). Kini 1 job berurutan per jenis (concurrency 3, jeda 300 ms), timeout tiap panggilan 10 dtk, FLOOD_WAIT otomatis dijeda, chat yang selalu gagal dilewati. Aktivasi langsung merespons.
- Berhenti sendiri (7 jam): job memegang client lama; setelah reconnect/restart client berganti sehingga mati diam-diam. Kini client diambil terbaru tiap siklus + resume otomatis lewat ready-hook saat userbot online + watchdog 60 detik.
- Durasi default 60 hari (env FAKE_ACTIVITY_DURATION_MS). `.activity` & `.fakexxx status` menampilkan NYALA/MATI, mode, jumlah target, waktu selesai (WIB) dan sisa waktu.
- Env opsional: FAKE_ACTIVITY_CONCURRENCY (3), FAKE_ACTIVITY_GAP_MS (300), FAKE_ACTIVITY_REFRESH_MS (2800).

## 8. v11 — Session terhapus saat fake activity mode all
- Penyebab: `isPermanentSessionError` memakai regex `USER_DEACTIVATED` yang juga cocok dengan `INPUT_USER_DEACTIVATED` (artinya akun TARGET/lawan chat sudah dihapus). Error itu dianggap "akun userbot dinonaktifkan" → session dihapus otomatis.
- Fix: regex diberi `(?<!INPUT_)`; hanya USER_DEACTIVATED / USER_DEACTIVATED_BAN / AUTH_KEY_UNREGISTERED / SESSION_REVOKED / SESSION_EXPIRED yang dianggap session mati.
- Fake activity: akun terhapus (`isDeleted`) dan bot dilewati saat mode all.

## 9. v12 — Fake Activity berbasis PEMICU (event-driven)
- Sebelumnya: loop mengirim indikator terus-menerus ke SEMUA grup/PM tanpa melihat aktivitas → animasi sering tidak tampak / terkena flood.
- Sekarang (pola ubot lain): fitur "nyala" = siaga (60 hari). Ada chat masuk di sebuah chat → animasi muncul di chat itu; sepi `FAKE_ACTIVITY_IDLE_MS` (default 25 dtk) → diam; ada chat lagi → nyala lagi. Banyak grup bisa menyala bersamaan.
- Chat dari akun userbot sendiri (teks biasa) juga memicu animasi.
- Antar akun userbot muncul bergantian: jeda acak `FAKE_ACTIVITY_STAGGER_MIN_MS`/`MAX_MS` (default 400–4500 ms).
- Mode `group` = hanya grup/supergroup, `all` = grup + PM (bot & akun terhapus dilewati), `on` = chat ini saja.
- Tidak lagi memindai semua dialog saat `group`/`all` → aktif instan.
- plugins.js: scoped registry kini meneruskan `registerIncoming` & `registerOwnText` ke modul.
- Opsional .env: FAKE_ACTIVITY_IDLE_MS, FAKE_ACTIVITY_REFRESH_MS, FAKE_ACTIVITY_STAGGER_MIN_MS, FAKE_ACTIVITY_STAGGER_MAX_MS.
