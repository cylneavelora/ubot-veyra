/**
 * Elysia Quotes ported to UBOT Veyra (Telegram / mtcute)
 * Category: Quotes
 */
export const meta = { hidden: true, title: 'Elysia Quotes Core', description: 'Internal quotes from Elysia' }

import { randomInt } from 'node:crypto'

const QUOTES = {

  faktaangkasa: [
    "Satu hari di planet Venus lebih lama daripada satu tahunnya mengelilingi Matahari."
  ],
  faktadunia: [
    "Indonesia adalah negara kepulauan terbesar di dunia dengan lebih dari 17.000 pulau."
  ],
  faktahewan: [
    "Lumba-lumba tidur dengan satu mata terbuka dan setengah otaknya tetap terjaga.",
    "Kupu-kupu mengecap rasa makanan menggunakan kakinya."
  ],
  faktasains: [
    "Cahaya matahari membutuhkan sekitar 8 menit 20 detik untuk sampai ke Bumi.",
    "Air panas dalam kondisi tertentu bisa membeku lebih cepat dari air dingin (Efek Mpemba)."
  ],
  faktasejarah: [
    "Candi Borobudur dibangun pada abad ke-8 hingga ke-9 pada masa Dinasti Syailendra.",
    "Perpustakaan tertua yang masih beroperasi adalah Al-Qarawiyyin di Maroko (859 M)."
  ],
  faktatubuh: [
    "Jantung manusia berdetak rata-rata lebih dari 100.000 kali setiap hari."
  ],
  faktaunikv3: [
    "Madu alami tidak pernah basi—madu berusia 3.000 tahun di makam Mesir masih bisa dimakan!",
    "Gurita memiliki 3 jantung dan darah berwarna biru."
  ],
  gombalan: [
    "Kamu tahu nggak bedanya kamu sama Wi-Fi? Kalau Wi-Fi nyambung ke HP, kalau kamu langsung nyambung ke hati."
  ],
  pantunagama: [
    "Pohon rindang di tepi kali,\nTempat berteduh di siang hari.\nPerbanyak syukur setiap hari,\nHidup tenang diberkahi Ilahi."
  ],
  pantuncinta: [
    "Pergi ke taman memetik melati,\nMelati mekar di pagi hari.\nWalau jarak memisahkan hati,\nNamamu tetap di sanubari."
  ],
  pantunjenaka: [
    "Beli bakso di pinggir jalan,\nDimakan hangat pakai sambal.\nKatanya mau diet bulanan,\nBaru sejam sudah lapar total."
  ],
  pantunlucu: [
    "Jalan-jalan ke kota Tua,\nJangan lupa beli ketupat.\nNiat hati ingin jadi kaya,\nEh bangun tidur malah telat."
  ],
  pantunnasihat: [
    "Berakit-rakit ke hulu,\nBerenang-renang ke tepian.\nBersakit-sakit dahulu,\nBersenang-senang kemudian."
  ],
  pantunperpisahan: [
    "Kalau ada sumur di ladang,\nBoleh kita menumpang mandi.\nKalau ada umur yang panjang,\nBoleh kita berjumpa lagi."
  ],
  pantunsemangat: [
    "Burung elang terbang tinggi,\nMelintasi awan di langit biru.\nAyo bangun dan kejar mimpi,\nJangan tunda sampai waktu berlalu."
  ],
  qanime: [
    "Kalau kamu tidak mengambil risiko, kamu tidak bisa menciptakan masa depan. — One Piece",
    "Jangan menyerah, awal memang selalu yang paling sulit. — Haikyuu!!"
  ],
  qbijak: [
    "Tenang bukan berarti tak peduli, tapi memilih mana yang layak diberi energi."
  ],
  qcinta: [
    "Cinta terbaik adalah yang membuatmu merasa pulang, bukan terus berlari.",
    "Sederhana saja: saling jaga, saling dengar, saling bertahan."
  ],
  qcoding: [
    "Kode yang rapi hari ini menyelamatkan tidurmu besok malam.",
    "Bug bukan musuh, tapi petunjuk di mana logika kita perlu diperkuat."
  ],
  qfilsafat: [
    "Kebahagiaan bergantung pada kualitas pikiranmu sendiri. — Marcus Aurelius"
  ],
  qgalau: [
    "Yang paling berat bukan melepas, tapi membiasakan diri tanpa kabarmu.",
    "Kita pernah sedekat nadi, sebelum akhirnya asing kembali."
  ],
  qhidup: [
    "Hidup bukan tentang menunggu badai reda, tapi belajar menari di bawah hujan."
  ],
  qhujan: [
    "Hujan jatuh tanpa meminta izin, sama seperti rindu yang datang tiba-tiba."
  ],
  qislami: [
    "Sesungguhnya bersama kesulitan ada kemudahan. (QS. Al-Insyirah: 6)",
    "Jangan bersedih, Allah selalu bersama orang-orang yang sabar."
  ],
  qkopi: [
    "Secangkir kopi tidak menyelesaikan masalah, tapi membuat kepala lebih tenang menghadapinya."
  ],
  qlucu: [
    "Hidup itu kayak Wi-Fi tetangga, kelihatan dekat tapi susah nyambung."
  ],
  qmalam: [
    "Istirahatlah. Dunia bisa menunggu sampai kamu pulih esok pagi."
  ],
  qmotivasi: [
    "Mulai saja dulu, sempurna bisa menyusul sambil berjalan.",
    "Langkah kecil setiap hari lebih kuat daripada rencana besar tanpa aksi.",
    "Jangan bandingkan bab 1-mu dengan bab 20 orang lain."
  ],
  qpagi: [
    "Pagi baru, energi baru, kesempatan baru untuk jadi versi terbaikmu."
  ],
  qremaja: [
    "Masa muda terlalu berharga untuk dihabiskan hanya dengan ragu-ragu."
  ],
  qsabar: [
    "Sabar itu bukan diam pasrah, tapi tetap melangkah meski prosesnya lambat."
  ],
  qsahabat: [
    "Sahabat sejati datang saat dunia pergi, dan tetap tinggal saat badai mereda."
  ],
  qsenja: [
    "Senja mengajarkan bahwa perpisahan pun bisa terlihat indah."
  ],
  qsukses: [
    "Konsistensi mengalahkan bakat ketika bakat tidak mau bekerja keras."
  ],
  qsyukur: [
    "Hati yang bersyukur selalu menemukan cukup, bahkan dalam kesederhanaan."
  ],
  quotebisnis: [
    "Bisnis hebat dimulai dari menyelesaikan masalah nyata orang lain.",
    "Omset itu kebanggaan, profit itu kewarasan, cashflow itu nyawa.",
    "Pelanggan yang puas adalah tim marketing terbaik yang tidak perlu digaji.",
    "Mulai kecil, bergerak cepat, evaluasi rutin, dan konsisten bertumbuh.",
    "Kualitas pelayanan membuat orang kembali bahkan ketika kompetitor lebih murah."
  ],
  quotecinta: [
    "Cinta yang dewasa adalah memilih untuk tetap memahami bahkan di hari-hari sulit.",
    "Perhatian kecil yang tulus lebih berharga daripada janji besar tanpa bukti.",
    "Saling mendukung untuk bertumbuh adalah bentuk kasih sayang yang paling indah.",
    "Cinta bukan tentang memiliki, melainkan saling menjaga kepercayaan."
  ],
  quotecoding: [
    "Kode yang baik adalah kode yang mudah dibaca manusia, bukan cuma dimengerti mesin.",
    "Sebelum mengoptimasi, pastikan dulu kodenya benar-benar bekerja.",
    "Debugging itu seperti jadi detektif di film kriminal di mana kamu sendiri pelakunya.",
    "Satu jam perencanaan bisa menghemat sepuluh jam refactoring.",
    "Jangan takut error; setiap stack trace adalah petunjuk menuju solusi."
  ],
  quotecrypto: [
    "DYOR (Do Your Own Research) adalah tameng terbaik di pasar yang bergerak 24/7.",
    "Jangan FOMO saat lilin hijau sudah di pucuk; beli saat ada rencana, bukan emosi.",
    "Not your keys, not your coins — keamanan aset selalu nomor satu.",
    "Volatilitas tinggi berarti peluang besar sekaligus risiko besar; jaga manajemen modal.",
    "Profit belum jadi milikmu sampai kamu benar-benar take profit."
  ],
  quotefilosofi: [
    "Mengenal diri sendiri adalah awal dari segala kebijaksanaan. — Aristoteles",
    "Hidup yang tidak direfleksikan akan berlalu begitu saja tanpa arah.",
    "Pikiran yang tenang melihat solusi; pikiran yang panik hanya melihat rintangan.",
    "Kebahagiaan bergantung pada kualitas pikiran kita sendiri."
  ],
  quotegalau: [
    "Tidak apa-apa merasa lelah, yang penting jangan berhenti menyayangi dirimu sendiri.",
    "Beberapa orang memang hanya mampir untuk memberi pelajaran, bukan untuk tinggal.",
    "Melepaskan sesuatu yang menyakitkan adalah langkah awal menuju ketenangan.",
    "Waktu tidak menghapus kenangan, tapi ia melunakkan rasa sakitnya."
  ],
  quotegamer: [
    "Kalah di satu match bukan akhir; evaluasi strategi lalu main lebih tajam.",
    "Skill tinggi tetap butuh kerja sama tim untuk menang di late game.",
    "Istirahat sejenak saat lose streak lebih bijak daripada memaksa push rank.",
    "Setiap pro player pernah mulai dari level 1.",
    "Fokus ke objektif, bukan cuma ngejar kill."
  ],
  quotehujan: [
    "Hujan tidak pernah meminta izin untuk turun, ia hanya datang membawa kesejukan.",
    "Di balik awan mendung dan rintik hujan, selalu ada tanah yang kembali subur.",
    "Suara hujan adalah musik paling jujur untuk menemani malam yang sunyi.",
    "Jangan benci hujan, tanpa hujan tidak akan pernah ada pelangi."
  ],
  quotekeluarga: [
    "Keluarga adalah tempat pulang terbaik, sejauh apa pun langkah membawamu pergi.",
    "Waktu berkualitas bersama keluarga adalah investasi yang tidak pernah merugi.",
    "Doa orang tua adalah kekuatan paling sunyi yang selalu menjaga langkah kita.",
    "Rumah bukan sekadar bangunan, melainkan orang-orang yang menunggumu pulang."
  ],
  quotekopi: [
    "Kopi pahit pun tetap dinikmati, karena hidup tidak selalu harus manis untuk terasa nikmat.",
    "Ide besar sering lahir dari secangkir kopi hangat dan pikiran yang tenang.",
    "Seduh perlahan, nikmati prosesnya, seperti membangun mimpi dari nol.",
    "Satu tegukan kopi, seribu semangat untuk menuntaskan tugas hari ini."
  ],
  quotelucu: [
    "Kerja keras itu penting, tapi rebahan juga bagian dari menjaga stabilitas mental.",
    "Dompetku seperti bawang: setiap kali dibuka selalu bikin menangis.",
    "Rencana tidur jam 10, realita masih scroll HP jam 2 pagi.",
    "Hidup itu singkat, tersenyumlah selagi masih punya gigi."
  ],
  quotemalam: [
    "Malam adalah ruang tenang untuk berdamai dengan hal-hal yang belum selesai hari ini.",
    "Bintang hanya terlihat jelas ketika langit cukup gelap.",
    "Istirahatkan pikiranmu malam ini; esok selalu membawa kesempatan baru.",
    "Heningnya malam sering kali memberi jawaban yang tidak terdengar di riuhnya siang."
  ],
  quotepagi: [
    "Pagi adalah halaman kosong; tuliskan langkah terbaikmu hari ini.",
    "Mulai hari dengan syukur, lanjutkan dengan aksi kecil yang konsisten.",
    "Tidak perlu menunggu sempurna untuk memulai pagi yang produktif.",
    "Energi pagimu menentukan ritme seluruh harimu."
  ],
  quotepersahabatan: [
    "Sahabat sejati hadir bukan hanya saat tertawa, tapi juga saat kamu kehabisan kata.",
    "Pertemanan yang tulus tidak diukur dari seberapa sering bertemu, melainkan seberapa kuat saling menjaga.",
    "Bersama teman yang tepat, beban berat terasa jauh lebih ringan.",
    "Hargai sahabat yang berani mengingatkanmu saat kamu mulai melenceng."
  ],
  quotesaham: [
    "Pasar saham adalah alat pemindah uang dari orang tidak sabar ke orang sabar. — Warren Buffett",
    "Jangan pernah berinvestasi pada bisnis yang tidak kamu pahami.",
    "Harga adalah apa yang kamu bayar, nilai adalah apa yang kamu dapatkan.",
    "Saat orang lain serakah, berhati-hatilah; saat orang lain takut, lihatlah peluang.",
    "Dividen yang konsisten adalah hadiah terbaik bagi investor jangka panjang."
  ],
  quotesenja: [
    "Senja mengajarkan bahwa sesuatu yang indah tidak harus bertahan selamanya untuk bermakna.",
    "Di ujung hari yang lelah, langit jingga selalu punya cara menenangkan pikiran.",
    "Terkadang kita hanya butuh duduk tenang, menatap senja, dan mensyukuri hari ini.",
    "Matahari terbenam bukan tanda berakhir, melainkan janji akan pagi yang baru."
  ],
  quotesindiran: [
    "Sibuk memperbaiki diri jauh lebih elegan daripada sibuk mengomentari hidup orang lain.",
    "Janji manis tanpa aksi cuma bikin diabetes, bukan solusi.",
    "Kalau tidak bisa membantu mempermudah, minimal jangan ikut mempersulit.",
    "Diam bukan berarti tidak tahu, hanya memilih mana yang layak ditanggapi."
  ],
  quotestoik: [
    "Fokuslah pada apa yang bisa kamu kendalikan, dan lepaskan apa yang di luar kendalimu. — Epictetus",
    "Kita lebih sering menderita dalam imajinasi daripada dalam kenyataan. — Seneca",
    "Hambatan menuju tindakan memajukan tindakan; apa yang menghalangi jalan menjadi jalan itu sendiri. — Marcus Aurelius",
    "Ketenangan batin lahir saat kamu berhenti menuntut dunia berjalan persis seperti maumu."
  ],
  quotesukses: [
    "Sukses adalah akumulasi dari kebiasaan kecil yang dilakukan setiap hari.",
    "Disiplin mengalahkan motivasi ketika semangat sedang turun.",
    "Orang sukses bukan yang tidak pernah gagal, tapi yang paling cepat belajar dari kegagalan.",
    "Fokus pada progres 1% setiap hari; dalam setahun hasilnya luar biasa."
  ],
  tipscoding: [
    "Beri nama variabel dan fungsi yang jelas mendeskripsikan tujuannya.",
    "Pisahkan fungsi panjang menjadi modul kecil yang masing-masing punya satu tanggung jawab.",
    "Selalu tangani error (try/catch) di operasi jaringan dan baca/tulis file.",
    "Commit perubahan kecil secara berkala dengan pesan yang jelas."
  ],
  tipscontent: [
    "3 detik pertama (hook) sangat menentukan apakah penonton lanjut menonton atau scroll.",
    "Fokus pada satu pesan utama per konten agar mudah diingat dan dibagikan.",
    "Konsistensi jadwal upload lebih penting daripada menunggu peralatan mahal.",
    "Akhiri konten dengan ajakan interaksi (CTA) yang ringan dan natural."
  ],
  tipsdesain: [
    "Batasi palet warna utama maksimal 2–3 warna agar tampilan tetap harmonis.",
    "Beri ruang kosong (whitespace) yang lega supaya elemen penting lebih menonjol.",
    "Gunakan hierarki ukuran font yang tegas antara judul, subjudul, dan isi.",
    "Pastikan kontras teks dan latar belakang tinggi agar nyaman dibaca di layar HP."
  ],
  tipsfokus: [
    "Kerjakan satu tugas sampai tuntas (single-tasking) daripada multitasking.",
    "Rapikan meja kerja dan tutup tab browser yang tidak relevan.",
    "Minum segelas air putih dan lakukan peregangan ringan saat fokus mulai buyar.",
    "Pecah tugas besar menjadi langkah kecil yang jelas."
  ],
  tipsjualan: [
    "Tampilkan foto/preview produk yang jernih dan jujur sesuai kondisi asli.",
    "Balas chat calon pembeli dengan cepat, ramah, dan langsung jawab intinya.",
    "Tunjukkan testimoni nyata agar pembeli baru merasa aman bertransaksi.",
    "Tawarkan paket bundling untuk meningkatkan rata-rata nilai pesanan."
  ],
  tipskarier: [
    "Dokumentasikan setiap pencapaian dan proyekmu ke dalam portofolio rapi.",
    "Bangun relasi tulus dengan membantu orang lain sebelum meminta bantuan.",
    "Pelajari satu skill baru yang relevan setiap kuartal agar tetap kompetitif.",
    "Minta feedback secara rutin untuk mempercepat perkembangan diri."
  ],
  tipsnabung: [
    "Sisihkan tabungan di awal saat uang masuk, bukan menunggu sisa di akhir bulan.",
    "Gunakan prinsip 50/30/20: 50% kebutuhan, 30% keinginan, 20% tabungan/investasi.",
    "Tunggu 48 jam sebelum membeli barang non-esensial untuk mencegah belanja impulsif.",
    "Catat pengeluaran kecil harian; kebocoran finansial sering datang dari hal receh."
  ],
  tipsproduktif: [
    "Gunakan teknik Pomodoro: fokus 25 menit tanpa distraksi, lalu istirahat 5 menit.",
    "Tulis maksimal 3 prioritas utama setiap pagi sebelum membuka media sosial.",
    "Aturan 2 menit: jika tugas bisa selesai di bawah 2 menit, kerjakan sekarang juga.",
    "Matikan notifikasi yang tidak penting saat sesi deep work."
  ],
  tipspublicspeaking: [
    "Buka presentasi dengan pertanyaan singkat atau fakta menarik untuk mengunci perhatian.",
    "Atur tempo bicara sedikit lebih pelan dan manfaatkan jeda 2 detik di poin penting.",
    "Latih 3 menit pertama sampai hafal di luar kepala agar rasa gugup cepat hilang.",
    "Kontak mata bergantian ke beberapa titik audiens membangun rasa percaya diri."
  ],
  tipstidur: [
    "Kurangi paparan layar biru 30–60 menit sebelum waktu tidur.",
    "Usahakan jam tidur dan bangun konsisten setiap hari, termasuk akhir pekan.",
    "Hindari kafein minimal 6 jam sebelum tidur agar siklus tidur nyenyak.",
    "Buat kamar sedikit lebih sejuk dan redup untuk membantu produksi melatonin."
  ],
}

const TITLES = {

  faktaangkasa: "Fakta Angkasa",
  faktadunia: "Fakta Dunia",
  faktahewan: "Fakta Hewan",
  faktasains: "Fakta Sains",
  faktasejarah: "Fakta Sejarah",
  faktatubuh: "Fakta Tubuh",
  faktaunikv3: "Fakta Unik",
  gombalan: "Gombalan",
  pantunagama: "Pantun Agama",
  pantuncinta: "Pantun Cinta",
  pantunjenaka: "Pantun Jenaka",
  pantunlucu: "Pantun Lucu",
  pantunnasihat: "Pantun Nasihat",
  pantunperpisahan: "Pantun Perpisahan",
  pantunsemangat: "Pantun Semangat",
  qanime: "Quote Anime",
  qbijak: "Quote Bijak",
  qcinta: "Quote Cinta",
  qcoding: "Quote Coding",
  qfilsafat: "Quote Filsafat",
  qgalau: "Quote Galau",
  qhidup: "Quote Hidup",
  qhujan: "Quote Hujan",
  qislami: "Quote Islami",
  qkopi: "Quote Kopi",
  qlucu: "Quote Lucu",
  qmalam: "Quote Malam",
  qmotivasi: "Quote Motivasi",
  qpagi: "Quote Pagi",
  qremaja: "Quote Remaja",
  qsabar: "Quote Sabar",
  qsahabat: "Quote Sahabat",
  qsenja: "Quote Senja",
  qsukses: "Quote Sukses",
  qsyukur: "Quote Syukur",
  quotebisnis: "Quote Bisnis",
  quotecinta: "Quote Cinta",
  quotecoding: "Quote Coding",
  quotecrypto: "Quote Crypto",
  quotefilosofi: "Quote Filosofi",
  quotegalau: "Quote Galau",
  quotegamer: "Quote Gamer",
  quotehujan: "Quote Hujan",
  quotekeluarga: "Quote Keluarga",
  quotekopi: "Quote Kopi",
  quotelucu: "Quote Lucu",
  quotemalam: "Quote Malam",
  quotepagi: "Quote Pagi",
  quotepersahabatan: "Quote Persahabatan",
  quotesaham: "Quote Saham",
  quotesenja: "Quote Senja",
  quotesindiran: "Quote Sindiran",
  quotestoik: "Quote Stoik",
  quotesukses: "Quote Sukses",
  tipscoding: "Tips Coding",
  tipscontent: "Tips Content",
  tipsdesain: "Tips Desain",
  tipsfokus: "Tips Fokus",
  tipsjualan: "Tips Jualan",
  tipskarier: "Tips Karier",
  tipsnabung: "Tips Nabung",
  tipsproduktif: "Tips Produktif",
  tipspublicspeaking: "Tips Public Speaking",
  tipstidur: "Tips Tidur",
}

const escQ = (s) => String(s ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')

async function replyRichOrHtml(ctx, html, title) {
  if (ctx.rich?.reply) {
    try {
      return await ctx.rich.reply(html, { title: title || 'Quotes', description: title || 'Quotes' })
    } catch {}
  }
  return ctx.client.sendText(ctx.msg.chat.id, html, { replyTo: ctx.msg.id, parseMode: 'html' })
}

export async function elysiaQuotes(ctx, action) {
  const prefix = ctx.prefix || '.'
  if (action === 'quotes' || action === 'quotesmenu') {
    const keys = Object.keys(QUOTES).sort()
    const list = keys.map(k => `• <code>${escQ(prefix + k)}</code>`).join('<br>')
    const html = `<h2>${ctx.rich?.emoji?.('speech_balloon') || '💬'} QUOTES MENU</h2>
<p>Daftar quotes, pantun &amp; tips:</p>
<blockquote>${list}</blockquote>
<blockquote>Contoh: <code>${escQ(prefix)}qmotivasi</code></blockquote>`
    return replyRichOrHtml(ctx, html, 'Quotes Menu')
  }
  const list = QUOTES[action]
  if (!list || !list.length) {
    const html = `<h2>${ctx.rich?.emoji?.('cancel') || '❌'} Tidak ditemukan</h2>
<p>Quote tidak ditemukan. Ketik <code>${escQ(prefix)}quotes</code> untuk melihat daftar.</p>`
    return replyRichOrHtml(ctx, html, 'Quotes')
  }
  const pick = list[randomInt(list.length)]
  const title = TITLES[action] || action
  const html = `<h2>${ctx.rich?.emoji?.('speech_balloon') || '💬'} ${escQ(title)}</h2>
<blockquote><i>"${escQ(pick)}"</i></blockquote>`
  return replyRichOrHtml(ctx, html, title)
}
