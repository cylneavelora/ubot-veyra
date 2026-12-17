# Elysia → UBOT Veyra — Maker Full Port

## Status
- **Semua 154 nama fitur Maker Elysia terdaftar** di menu `.maker`
- **Text style aktif stabil**: 40+ (native, tanpa API)
- **Image maker aktif**: codesnap, oogway, supreme, colorview, ytbanner, wanted, wasted, triggered, jail, blur, dll.
- Output memakai **Rich Message** + emoji premium Veyra
- File original UBOT Veyra **utuh** (core, package.json, data, storage, modules lain tidak dihapus)

## Cara pakai
```
.maker                 → menu lengkap + total + panduan
.royaltext Celine
.glitchtext Teks
.codesnap console.log("hi")
.oogway Yesterday is history
.supreme Hello
.wasted https://i.imgur.com/xxx.jpg
```

## Instalasi
1. Extract ZIP ke root project
2. Salin `.env.example` → `.env` lalu isi API_ID, API_HASH, BOT_TOKEN, OWNER_ID
3. `bash start.sh`

Beberapa fitur canvas/fake lanjutan (ektp, fakecall, idcard, dll) sudah terdaftar di menu dan akan dibalas rich notice; backend canvas-nya dipoles bertahap.

## Perbaikan Backend Maker (batch 1)
Backend asli Elysia kini dipakai di Telegram (`modules/_elysia_backend.js`):
- **32 text-effect ephoto360** (royaltext, glowingtext, neonglitch, galaxystyle, dll.) → hasil gambar asli, bukan teks emoji. Jika server ephoto down → fallback teks + peringatan.
- **API canvas**: iqc, iqc2, musiccard, balogo, gura, boardingpass, juarabadminton, fakecall (android/ios), tiktokchat, fakeml, faketweet/fake-tweet, img2ios, fakeimgios.
- Input gambar: kirim foto + caption, atau reply foto; avatar default = foto profil pengirim.
- Error API kini tampil jelas (bukan kartu palsu).
- Env opsional: `ZELAPI_KEY`, `THERESAV_KEY`, `OBSCURA_KEY`.
Batch berikutnya: kartu canvas lokal (ektp, fakedev*, fakeff*, fakestory*, iqc*, card/badge).
