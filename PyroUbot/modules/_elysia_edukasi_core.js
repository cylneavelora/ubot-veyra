/**
 * Elysia Edukasi ported to UBOT Veyra (Telegram / mtcute)
 * Category: Edukasi
 */
export const meta = { hidden: true, title: 'Elysia Edukasi Core', description: 'Internal edukasi content from Elysia' }

const CONTENT = {
  angkajepang: `🇯🇵 *ANGKA JEPANG 1-10*
1: Ichi | 2: Ni | 3: San | 4: Yon | 5: Go
6: Roku | 7: Nana | 8: Hachi | 9: Kyuu | 10: Juu`,
  antonim: `📚 *ANTONIM*
• Panjang × Pendek | Cepat × Lambat
• Gelap × Terang | Kaya × Miskin
• Besar × Kecil | Awal × Akhir`,
  etikatanya: `🤝 *ETIKA BERTANYA*
1. Sapa singkat & langsung ke inti
2. Sertakan detail error/screenshot
3. Ucapkan terima kasih setelah dibantu`,
  golongandarah: `🩸 *GOLONGAN DARAH*
• O: donor universal (sel darah merah)
• AB: penerima universal
• A: terima dari A & O
• B: terima dari B & O`,
  hurufjepang: `🇯🇵 *HURUF JEPANG*
• Hiragana: あ(a) い(i) う(u) え(e) お(o)
• Katakana: ア(a) イ(i) ウ(u) エ(e) オ(o)`,
  hurufkorea: `🇰🇷 *VOKAL HANGUL*
ㅏ(a) ㅓ(eo) ㅗ(o) ㅜ(u) ㅡ(eu) ㅣ(i)`,
  ibukotadunia: `🌍 *IBU KOTA DUNIA*
• Indonesia: Jakarta | Jepang: Tokyo
• Korea Selatan: Seoul | Inggris: London
• Prancis: Paris | Jerman: Berlin
• AS: Washington D.C. | Turki: Ankara`,
  ibukotaprov: `🇮🇩 *IBU KOTA PROVINSI (CONTOH)*
• Jawa Timur: Surabaya | Jawa Barat: Bandung
• Jawa Tengah: Semarang | Bali: Denpasar
• Sulsel: Makassar | Sumut: Medan | Kaltim: Samarinda`,
  irregularverb: `📘 *IRREGULAR VERBS*
• go - went - gone
• eat - ate - eaten
• see - saw - seen
• write - wrote - written
• take - took - taken`,
  istilahekonomi: `📈 *ISTILAH EKONOMI*
• Inflasi: kenaikan harga umum
• ROI: tingkat pengembalian investasi
• Cashflow: arus kas masuk & keluar`,
  istilahit: `💻 *ISTILAH IT*
• API: penghubung antar aplikasi
• Frontend: tampilan pengguna | Backend: logika server
• Database: penyimpanan data terstruktur`,
  kodenegara: `☎️ *KODE NEGARA*
• Indonesia: +62 | Malaysia: +60 | Singapura: +65
• Jepang: +81 | Korea Selatan: +82 | AS: +1 | Inggris: +44`,
  kosakataen: `🇬🇧 *KOSAKATA HARIAN*
• Resilient: tangguh | Grateful: bersyukur
• Consistent: konsisten | Focus: fokus`,
  kosakatajp: `🇯🇵 *KOSAKATA JEPANG*
• Ohayou: Selamat pagi | Arigatou: Terima kasih
• Ganbatte: Semangat | Sumimasen: Permisi/Maaf`,
  kosakatakr: `🇰🇷 *KOSAKATA KOREA*
• Annyeonghaseyo: Halo | Gamsahamnida: Terima kasih
• Fighting: Semangat | Saranghae: Aku sayang kamu`,
  majassastra: `✍️ *MAJAS POPULER*
• Personifikasi: benda mati seolah hidup
• Hiperbola: melebih-lebihkan
• Metafora: perbandingan langsung
• Ironi: sindiran halus`,
  organtubuh: `🫀 *ORGAN VITAL MANUSIA*
• Jantung: memompa darah
• Paru-paru: pertukaran O2 & CO2
• Hati: detoksifikasi & metabolisme
• Ginjal: menyaring racun darah
• Otak: pusat saraf & kendali`,
  pahlawannasional: `🇮🇩 *PAHLAWAN NASIONAL*
• Ir. Soekarno & Drs. Moh. Hatta
• R.A. Kartini | Ki Hajar Dewantara
• Jenderal Sudirman | Pangeran Diponegoro
• Cut Nyak Dien | Pattimura`,
  peribahasaid: `📜 *PERIBAHASA*
• Tong kosong nyaring bunyinya (banyak bicara minim ilmu)
• Sedia payung sebelum hujan (waspada sebelum masalah datang)`,
  planetinfo: `🌌 *INFO PLANET*
• Terbesar: Jupiter | Terkecil: Merkurius
• Terpanas: Venus | Bercincin indah: Saturnus`,
  platnomor: `🚗 *PLAT NOMOR INDONESIA*
• B: Jakarta | D: Bandung | L: Surabaya | N: Malang
• H: Semarang | AB: Yogyakarta | DK: Bali | DD: Makassar`,
  rumusfisika: `⚛️ *RUMUS DASAR FISIKA*
• Kecepatan: v = s / t
• Gaya: F = m × a
• Usaha: W = F × s
• Daya: P = W / t
• Energi Kinetik: Ek = ½ m v²
• Hukum Ohm: V = I × R`,
  rumuskimia: `🧪 *RUMUS DASAR KIMIA*
• Mol: n = m / Mr
• Molaritas: M = n / V
• Pengenceran: M1·V1 = M2·V2
• Gas Ideal: P·V = n·R·T
• pH = -log [H⁺]`,
  rumusluas: `📏 *RUMUS LUAS BANGUN DATAR*
• Persegi: s × s
• Persegi Panjang: p × l
• Segitiga: ½ × a × t
• Lingkaran: π × r²
• Trapesium: ½ × (a+b) × t`,
  rumusmtk: `📐 *RUMUS DASAR MATEMATIKA*
• Pythagoras: a² + b² = c²
• Kuadrat: x = (-b ± √(b²-4ac)) / 2a
• Deret Aritmatika: Un = a + (n-1)b
• Gradien: m = (y2-y1) / (x2-x1)`,
  rumusvolume: `🧊 *RUMUS VOLUME BANGUN RUANG*
• Kubus: s³
• Balok: p × l × t
• Tabung: π × r² × t
• Kerucut: ⅓ × π × r² × t
• Bola: ⁴⁄₃ × π × r³`,
  sejarahri: `📜 *TONGGAK SEJARAH RI*
• 20 Mei 1908: Kebangkitan Nasional
• 28 Okt 1928: Sumpah Pemuda
• 17 Agu 1945: Proklamasi Kemerdekaan
• 10 Nov 1945: Pertempuran Surabaya`,
  singkatanid: `📝 *SINGKATAN UMUM*
• KTP: Kartu Tanda Penduduk | SIM: Surat Izin Mengemudi
• BPJS: Badan Penyelenggara Jaminan Sosial
• BMKG: Badan Meteorologi, Klimatologi, dan Geofisika`,
  sinonim: `📚 *SINONIM*
• Besar = Raya | Cepat = Laju
• Pintar = Cerdas | Indah = Elok
• Sedih = Pilu | Berani = Tangguh`,
  tabelperiodik: `⚗️ *20 UNSUR KIMIA PERTAMA*
1.H 2.He 3.Li 4.Be 5.B 6.C 7.N 8.O 9.F 10.Ne
11.Na 12.Mg 13.Al 14.Si 15.P 16.S 17.Cl 18.Ar 19.K 20.Ca`,
  tatasurya: `🪐 *8 PLANET TATA SURYA*
1. Merkurius 2. Venus 3. Bumi 4. Mars
5. Jupiter 6. Saturnus 7. Uranus 8. Neptunus`,
  tenses: `🇬🇧 *TENSES DASAR*
• Simple Present: S + V1(s/es)
• Present Continuous: S + am/is/are + V-ing
• Simple Past: S + V2
• Simple Future: S + will + V1`,
  unsurkimia: `🧪 *UNSUR PENTING*
• H2O: Air | NaCl: Garam | CO2: Karbon dioksida | O2: Oksigen | Au: Emas | Fe: Besi`,
  vitamininfo: `🍊 *INFO VITAMIN*
• Vit A: kesehatan mata
• Vit B: energi & saraf
• Vit C: daya tahan tubuh
• Vit D: kekuatan tulang
• Vit E: antioksidan kulit
• Vit K: pembekuan darah`,
  zonawaktu: `🕒 *ZONA WAKTU INDONESIA*
• WIB (UTC+7): Sumatra, Jawa, Kalbar, Kalteng
• WITA (UTC+8): Bali, NTB, NTT, Kalimantan lainnya, Sulawesi
• WIT (UTC+9): Maluku & Papua`,
}

export async function elysiaEdukasi(ctx, action) {
  const text = CONTENT[action]
  const title = String(action || 'Edukasi')
  if (!text) {
    const miss = `<h2>${ctx.rich?.emoji?.('cancel') || '❌'} Tidak ditemukan</h2><p>Fitur edukasi tidak ditemukan.</p>`
    if (ctx.rich?.reply) {
      try { return await ctx.rich.reply(miss, { title: 'Edukasi', description: 'Tidak ditemukan' }) } catch {}
    }
    return ctx.client.sendText(ctx.msg.chat.id, '❌ Fitur edukasi tidak ditemukan.', { replyTo: ctx.msg.id })
  }
  // Convert *bold* markdown-ish to HTML for Telegram rich
  let body = text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
  body = body.replace(/\*([^*]+)\*/g, '<b>$1</b>').replace(/\n/g, '<br>')
  const html = `<h2>${ctx.rich?.emoji?.('book') || '📚'} ${title}</h2><blockquote>${body}</blockquote>`
  if (ctx.rich?.reply) {
    try { return await ctx.rich.reply(html, { title, description: title }) } catch {}
  }
  return ctx.client.sendText(ctx.msg.chat.id, html, { replyTo: ctx.msg.id, parseMode: 'html' })
}
