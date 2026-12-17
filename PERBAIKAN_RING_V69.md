# v69 - Tombol help melingkar
- Formasi per halaman (10 item): 1-2-2-2-2-1; sisa item mengikuti profil 9=1-2-3-2-1, 8=1-2-2-2-1, dst.
- Baris di-align center (`<tg-button-row align="center">`) sehingga lebar tombol mengikuti panjang label.
- Label terpendek di baris ujung (atas/bawah), label panjang dipasangkan dengan pendek di tengah.
- `rich-ui.js`: reflow greedy lama dilewati untuk keyboard help (ui:cat/ui:module/ih:c/ih:m).
- Env opsional: `RING_KEEP_ORDER=true` untuk menjaga urutan alfabet (tanpa pengurutan berdasar lebar).

## v71 - lebih natural
- Urutan asli (alfabet) dipertahankan, tanpa pengurutan paksa berdasar lebar.
- Label tidak dipotong/diganti (kalau kepanjangan, Telegram yang memotong tampilan).
- Pola 1-2-2-2-2-1 mengikuti contoh: tombol tunggal menjorok di tengah (spasi pengisi, `RING_SINGLE_MIN`, default 24), pasangan selebar penuh.
