# Perbaikan Emoji Premium

Prinsip: emoji premium tampil di pesan **bot** (Rich / Guest / Inline / Bot API) selama **pemilik bot (OWNER_ID) Premium**.
User ubot tidak perlu Premium. Akun non-Premium tidak bisa mengirim emoji premium dari akunnya sendiri (aturan Telegram).

## Bug yang diperbaiki
1. `richToBasicHtml` selalu membuang `<tg-emoji>` -> semua fallback Bot API (sendMessage, editMessageText, inline article) kehilangan emoji premium. Sekarang dipertahankan.
2. Fallback sesi userbot: tag HTML dikirim tanpa konversi emoji. Akun userbot Premium -> emoji premium ikut terkirim (`<emoji id>` mtcute); non-Premium -> emoji biasa (tanpa tag mentah).
3. `strictPremium` selalu aktif: kalau owner bukan Premium pesan bisa gagal total. Sekarang otomatis lunak bila owner terdeteksi non-Premium.
4. Baru `core/owner-premium.js`: deteksi status Premium owner (env > sesi owner live > data /start bot), cek ulang tiap 10 menit.

## .env
`OWNER_PREMIUM=auto|true|false` (default auto)

## Tes
`npm run emoji:test`
