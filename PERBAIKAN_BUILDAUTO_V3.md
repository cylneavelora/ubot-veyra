# Perbaikan BuildAuto v3

## 1. "Baca selengkapnya" pindah ke AKHIR teks
- Poin checklist (Fitur Unggulan dll) sekarang tampil penuh, tidak lagi dilipat di tengah ("Tampilkan semua (2 lagi)" dihapus).
- Semua bagian lipat digabung jadi SATU `📖 Baca selengkapnya` di paling akhir teks.
- Isinya: tabel link (Preview / Beli-Chat admin / Saluran Testimoni), link sekunder, dan sisa paragraf panjang.
  Link tidak lagi terlihat di badan pesan; baru muncul saat dibuka. Tombol link di bawah pesan tetap dibuat otomatis.
- Prompt AI (mode Rapikan & Buat) ikut diperbarui sesuai susunan ini.
- Cadangan: kalau Telegram menolak tabel di dalam bagian lipat, dikirim ulang otomatis sebagai baris "Label / link".

## 2. Nama model AI & watermark jadi teks kecil
- Tombol (inline keyboard) selalu tampil DI BAWAH pesan oleh Telegram, jadi teks tidak bisa diletakkan setelah tombol.
  Solusinya: nama model = baris teks kecil di ujung teks (tepat di atas tombol).
- Watermark/credits ("userbot by: @celineveyra"): garis pemisah dihapus, huruf tebal hias (𝐮𝐬𝐞𝐫𝐛𝐨𝐭) dinormalisasi ke huruf biasa, tampil kecil.
- Semua `<footer>` di modul lain ikut diseragamkan jadi teks kecil.
- Gaya diatur lewat `.env`:  `RICH_SMALL_TAG=small | sub | footer | plain`  (default small).

## 3. Model AI "masih GPT" / error 404 di console Groq
- Model `llama-3.3-70b-versatile` di `.env` tidak tersedia untuk key ini → HTTP 404 → bot mencari model lain di Groq
  dan memakai `openai/gpt-oss-120b`. Itu model open-weight milik OpenAI yang DIJALANKAN di Groq, bukan API OpenAI/GPT.
- Perbaikan: `GROQ_MODEL=openai/gpt-oss-120b` (langsung benar, tidak 404 lagi); bila suatu model ditolak, bot mencoba
  beberapa model lain dari daftar key kamu dan mengingat yang berhasil (`data/ai-model-cache.json`).
- Footer sekarang menampilkan provider: `gpt-oss-120b • Groq` (bukan lagi tampak seperti GPT biasa).
- `AI_REST_DISABLE=true`: bot tidak pernah diam-diam jatuh ke GPT tanpa key; kalau Groq gagal → Mode Lokal.
- Diagnosa: `npm run ai:check` (atau `node scripts/ai-check.js`) menampilkan status HTTP tiap langkah.

## 4. "id console error" (AUTH_KEY_DUPLICATED)
Itu bukan bug BuildAuto: session user tersebut dipakai di dua tempat sekaligus (panel lama / hosting lain masih hidup).
Matikan salah satunya, atau buat ulang session lewat login.
