# Perbaikan .play v23

**Masalah:** semua sumber lagu bergantung pada API Zyvor (insvid / savetube / allinone*) yang sudah mati
(404, "check the video url", MEDIA_TOO_SMALL, fetch failed) → `.play` selalu "Semua sumber gagal".

**Perbaikan (alur disamakan dengan bot WA):**
1. Cache disk dulu (`storage/cache/audio`) — lagu yang pernah diputar kirim instan.
2. Cari YouTube langsung (scrape hasil pencarian, tanpa API pihak ketiga) → fallback `yt-search` (bila terpasang) → Zyvor → Invidious.
3. Provider audio berurutan: **izuka ytmp3 → ytmp3.mobi (ymcdn) → Zyvor → Cobalt → PLAY_EXTRA_APIS → mp3juices**.
4. Validasi tiap file: bukan HTML/JSON, format dikenali (webm/aac/ogg dikonversi ke mp3 via ffmpeg-static),
   dan **durasi harus ≥ 90% durasi video** → file terpotong / preview 30 detik ditolak, lanjut provider berikutnya
   (jika video #1 gagal semua, dicoba video #2 dan #3).
5. Kirim audio: dengan cover → tanpa cover → sebagai dokumen (kalau gagal). Auto-tunggu FLOOD_WAIT ≤ 30 dtk.
6. Support link YouTube langsung: `.play https://youtu.be/xxxx`.

Tidak ada dependency baru (package-lock tetap valid). Semua setting opsional di `.env.example`.
