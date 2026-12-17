# Perbaikan RGB Button v14

Tombol HELP berganti warna biru → hijau → merah (semua tombol satu warna per frame),
dan ikon emoji tombol ikut berganti, seperti di video referensi.

## Bug yang diperbaiki
1. **Grup:** tiap pergantian warna memanggil `editRich` tanpa `inPlace`, sehingga bot
   MENGIRIM PESAN BARU setiap frame (spam, bukan animasi). Sekarang selalu edit in-place.
2. **Edit gagal → pesan turun jadi teks polos.** Sekarang `noDowngrade: true`, pesan rich
   tidak dirusak. Saat kena rate limit (429) langsung backoff memakai `retry_after` Telegram.
3. **`stopAllRgbForChat` mematikan SEMUA animasi inline milik semua user.** Sekarang hanya
   animasi milik chat / owner tersebut.
4. **Tidak ada antrean global**: banyak animator bisa membanjiri Bot API. Sekarang ada
   jarak minimal antar edit + batas animator bersamaan (40).
5. **Siklus terlalu pendek (12×):** default sekarang 40 frame (±36 detik), grup dibatasi 12 frame
   dengan jeda 3 detik (limit Telegram ±20 edit/menit per grup).
6. **Ikon tidak berganti:** ditambah rotasi ikon per frame (`RGB_ICONS=true`).
7. **Detail modul** (`ui:module`) sebelumnya tidak ada RGB, sekarang ikut beranimasi.

## Setting `.env`
```
RGB_BUTTONS=true          # saklar utama
RGB_DELAY_MS=900          # jeda ganti warna di private (min 700)
RGB_GROUP_DELAY_MS=3000   # jeda di grup
RGB_MAX_CYCLES=40         # jumlah frame (max 120)
RGB_STYLES=primary,success,danger
RGB_ICONS=true            # ikon ikut berganti
```

## Tes
`npm run rgb:test` (tanpa jaringan, Telegram di-stub).

## File yang berubah
- `PyroUbot/core/helpers/rgb-buttons.js` (ditulis ulang)
- `PyroUbot/core/control-bot.js` (builder keyboard menerima `frame`, RGB di detail modul)
- `PyroUbot/core/helpers/rich-ui.js` (short-circuit saat rate limit)
- `PyroUbot/config.js`, `.env`, `.env.example`, `package.json`
- `tests/test-rgb-buttons.mjs` (baru)

---

# Update v15 — penyebab RGB tidak jalan

**Akar masalah:** help userbot (`.help` di chat/grup) memakai jalur sendiri
(callback `ih:`, inline `help-N`, dan guest). Perbaikan v14 hanya menyentuh jalur
`ui:` (help di chat bot), sehingga di help userbot warna tidak pernah dianimasikan.

**Perbaikan v15:**
- RGB sekarang aktif di jalur `ih:` (tiap tombol kategori / halaman / modul ditekan).
- RGB mulai sejak help pertama tampil (inline lewat `chosen_inline_result`, guest, dan non-guest).
- `recolorMarkup()` mewarnai SEMUA tombol markup apa pun (tanpa ubah tiap builder keyboard).
- Saat RGB aktif, help inline pertama memakai inline keyboard asli agar Telegram
  memberi `inline_message_id`.
- Animasi lama dihentikan sebelum ganti halaman (tidak menimpa halaman baru).

**Wajib untuk animasi sejak tampilan pertama (mode inline):**
BotFather → `/setinlinefeedback` → pilih bot → **Enabled (100%)**.
Tanpa itu animasi tetap mulai begitu tombol pertama ditekan.

**Diagnosa:** lihat log konsol —
- `[RGB] mulai ...` = animasi dimulai
- `[RGB] answerGuestQuery result keys: ...` = info id pesan guest
- `[RGB] help tampil tanpa inline_message_id` = Inline Feedback belum aktif
- `[editRich] attempt ... failed` / `[RGB] berhenti` = Telegram menolak edit (kirim log ini)

---

# Update v16 — RGB lebih halus + bug tombol kotak terpisah

## 1) Pergantian warna terlalu cepat / kurang halus
Video referensi diukur frame demi frame: tiap warna bertahan **±3–6 detik**, dan peralihan
warnanya di-*crossfade* oleh klien Telegram sendiri (itulah yang terlihat "halus").
Script sebelumnya mengedit tiap **900 ms**, sehingga crossfade belum selesai dan warna
terlihat berkedip.

- Default `RGB_DELAY_MS` 900 → **3500** (min 1500, max 15000)
- Default `RGB_GROUP_DELAY_MS` 3000 → **3500** (min 3000, aman dari limit ±20 edit/menit grup)
- Batas frame di grup 12 → 20
- **.env** ikut diubah (nilai lama 900 di .env akan menimpa default). Mau lebih cepat/lambat,
  cukup ubah `RGB_DELAY_MS` (ms).

## 2) Tombol kotak terpisah dari teks Rich (saat `.help`)
Penyebab: di v15, saat RGB aktif help inline pertama sengaja dikirim dengan **inline keyboard
asli** (supaya dapat `inline_message_id`). Hasilnya tombol tampil sebagai kotak biru di
bawah bubble, terpisah dari teks rich, sampai animasi pertama mengedit pesan.

Perbaikan:
- Help inline pertama **selalu** memakai tombol yang ditanam di body Rich (`control-bot.js`).
- `editRich(..., bodyOnly: true)` dipakai animator RGB: kalau edit body gagal, animasi
  berhenti — **tidak** lagi jatuh ke keyboard kotak.

Catatan: animasi dimulai sejak tampilan pertama hanya jika Telegram memberi
`inline_message_id` lewat `chosen_inline_result` (BotFather → `/setinlinefeedback` → Enabled).
Kalau tidak, animasi mulai saat tombol pertama ditekan (tampilan tetap rapi, tanpa kotak).

## File yang berubah
`PyroUbot/config.js`, `PyroUbot/core/control-bot.js`, `PyroUbot/core/helpers/rgb-buttons.js`,
`PyroUbot/core/helpers/rich-ui.js`, `.env`, `.env.example`, `tests/test-rgb-buttons.mjs`
Tes: `npm run rgb:test`

---

# Update v17 — susunan tombol 6 kategori + transisi warna mengalir

## 1) Susunan tombol help
- Beranda help sekarang **6 kategori per halaman, 1 tombol per baris** (lebar tombol mengikuti teks),
  sisanya di halaman berikutnya lewat tombol ‹ n/N ›. Berlaku di help userbot (`ih:`) dan help bot (`ui:`).
- Ukuran halaman diatur satu tempat: `HELP_CAT_PAGE_SIZE` di `control-bot.js`.
- Daftar modul di dalam kategori tidak diubah.

## 2) Transisi warna
Hasil ukur per-frame: fade antar warna dilakukan klien Telegram, bukan bot
(Telegram Web ±0,13 dtk, Android referensi ±0,3 dtk). Bot hanya bisa mengirim 3 warna
(biru/hijau/merah), jadi lama fade tidak bisa diubah dari sisi bot.
Yang ditambahkan: **efek gelombang** — baris atas berganti dulu, baris bawah menyusul
(3 langkah × 350 ms), sehingga terlihat mengalir, bukan semua tombol patah serempak.
- Hanya di chat non-grup. Di grup tetap 1 edit per warna (limit edit grup ketat).
- Kena rate limit → gelombang mati otomatis untuk pesan itu, animasi lanjut serempak.
- `.env`: `RGB_WAVE_STEPS=3` (isi `1` untuk mematikan), `RGB_WAVE_STEP_MS=350`.

## File yang berubah
`PyroUbot/core/control-bot.js`, `PyroUbot/core/helpers/rgb-buttons.js`, `PyroUbot/config.js`,
`.env`, `.env.example`, `package.json`, `tests/test-rgb-buttons.mjs`, `tests/test-help-layout.mjs` (baru)
Tes: `npm run rgb:test`

---

# Update v17 — RGB serempak + ukuran tombol mengikuti nama

- **RGB serempak:** `RGB_WAVE_STEPS` default sekarang `1` → semua tombol ganti warna dalam satu edit
  (tidak lagi per baris). Ingin efek gelombang lama? set `RGB_WAVE_STEPS=3` di `.env`.
- **Tombol tidak panjang:** `rich-ui.js` → `reflowBodyRows()` menyusun ulang tombol per baris
  berdasar panjang nama (maks ±27 karakter / 3 tombol per baris). Tombol bernama pendek berdampingan,
  nama panjang berdiri sendiri sebagai chip. Baris navigasi `‹ 1/12 ›` tidak diubah.
  Atur lewat `RICH_BTN_ROW_BUDGET` dan `RICH_BTN_MAX_PER_ROW` (opsional di `.env`).

---

# Update v18
- **.play**: tidak lagi bergantung pada 1 URL audio. Kandidat dari mp3juices → ytplay → mp3juices (judul resmi) →
  allinone/v2/v3 → `PLAY_EXTRA_APIS` → findfreeapi dicoba berurutan; URL yang 404/bukan audio dilewati.
- **Kolom kosong bekas watermark** dihapus di semua modul: `rich-bridge.js` → `stripBlankWatermarkHtml()`
  (dipakai di `createRichPayload` & `appendCreditsHtml`) membuang blockquote/footer/small yang tak berisi huruf/angka
  saat `WATERMARK_ENABLED=false`. Blok watermark di `play.js` juga dihapus.

# Update v20 (.play)
- URL audio dibersihkan (`&amp;`, `\/`, path relatif → ditempel ke ZYVOR_API_BASE).
- mp3juices dicoba juga tanpa `type=audio`; ytplay dicoba dengan nama endpoint alternatif (`play`, `youtubeplay`).
- Pesan error menampilkan host+path URL yang gagal diunduh, supaya sumber masalah kelihatan.

# Update v21 (.play)
- Fallback terakhir: iTunes Search (tanpa API key) → kirim pratonton 30 detik bila semua sumber lagu penuh 404.
  Matikan dengan `PLAY_ITUNES_FALLBACK=false`.
- Tambah variasi header (Referer mp3juices) saat unduh audio.

# Update v22 (.play lagu PENUH)
- Pola dari ubot v260: cari video (ytplay → youtube-search → search-song) lalu MP3 penuh via
  Zyvor `insvid` → `savetube` (mp3) → allinone/v2/v3/v4 → Cobalt (audio) → mp3juices → PLAY_EXTRA_APIS.
- Pratonton iTunes 30 detik sekarang DEFAULT MATI (aktifkan: `PLAY_ITUNES_FALLBACK=true`).
- Opsional: `COBALT_API=<url instance cobalt>`.
