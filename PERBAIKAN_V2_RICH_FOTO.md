# Perbaikan V2 — fakedev, fakecall, wantedmeme, id, fotolive

- fakedev / fake / wantedmeme: foto + teks + emoji premium + tombol AMBIL FOTO jadi SATU Rich Message
  (core/helpers/rich-photo.js). Jika rich gagal: satu foto + caption, tidak pernah dobel.
- id: hanya satu pesan rich (kartu + tabel + Copy ID). Kartu memakai teks vektor
  (core/helpers/text-path.js + glyphs/*.json) → tidak kotak-kotak di server tanpa font.
- fotolive: caption memakai emoji premium.
- Tombol AMBIL FOTO memakai buffer lokal (cadangan bila IMGBB gagal).
- Disarankan: pindahkan IMGBB_API_KEY ke .env.
- Setelah ekstrak: npm install && npm start
