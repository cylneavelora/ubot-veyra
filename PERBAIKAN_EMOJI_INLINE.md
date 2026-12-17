# Emoji premium untuk akun non-Premium

- Aturan Bot API: emoji premium hanya untuk bot ber-username Fragment, atau pesan yang dikirim
  LANGSUNG oleh bot (chat pribadi/grup) bila pemiliknya Premium. Hasil "via @bot" tidak termasuk.
- Maka dipakai Guest Mode: GUEST_MODE=true (.env dan Variables hosting) + aktifkan Guest Mode di BotFather.
- Saved Messages dan channel tetap inline (emoji biasa).
- INLINE_PREMIUM=true hanya bila bot sudah punya username Fragment.
