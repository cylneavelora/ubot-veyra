export const meta = {
  title: 'TEBAK PIKIRANKU',
  description: 'Ambil satu pertanyaan random dari fitur Tebak Pikiranku pada bot.js.',
  usage: '{prefix}tebakpikiranku',
  category: 'Gabut',
  emoji: 'sparkle'
}


function esc(value = '') {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

function displayName(self = {}) {
  return String(
    self.displayName ||
    [self.firstName, self.lastName].filter(Boolean).join(' ') ||
    self.username ||
    self.id ||
    'Kamu'
  ).trim()
}

function pick(list = []) {
  return list[Math.floor(Math.random() * list.length)]
}

const PERTANYAAN = [
    "Kalau kamu punya remote buat pause waktu, apa hal nakal pertama yang kamu lakuin? 😏",
    "Pernah ga lagi coli terus tiba-tiba ada yang manggil? Gimana reaksimu? 🤣",
    "Lebih milih ga makan 3 hari atau ga coli 1 bulan? 😅",
    "Kalau ada artis yang tiba-tiba ngajak ngamar, siapa yang langsung kamu iyain? 😳",
    "Pilih: bokep HD tapi lemot atau bokep buram tapi lancar? 🤔",
    "Siapa orang di grup ini yang paling kelihatan mesum? Tag namanya! 😂",
    "Kalau hp-mu tiba-tiba kepegang emak, aplikasi apa yang paling kamu takutin kebuka duluan? 📱",
    "Pernah ga mimpi basah gara-gara orang yang ga kamu sangka? Ceritain dong 😝",
    "Kalau lagi coli terus listrik mati, lanjut atau berhenti? 🔦",
    "Lebih milih ketahuan pacar lagi coli atau ketahuan dosen lagi buka bokep? 🎓",
    "Kalau kamu bisa masuk ke otak temenmu, kira-kira hal mesum apa yang bakal kamu lihat? 👀",
    "Siapa di grup ini yang kayaknya paling sering nyimpen bokep di galeri? 📂",
    "Pernah ga pura-pura tidur biar bisa nguping orang lagi mesum? 🤫",
    "Kalau disuruh pilih: ga punya tangan atau ga punya internet, kamu pilih mana? 🤯",
    "Siapa tokoh kartun pertama yang bikin kamu mikir jorok waktu kecil? 🤭",
    "Lebih milih coli di kamar kos atau di wc umum? 🚽",
    "Kalau bot ini bisa ngasih rating tingkat mesummu (1-100), kira-kira kamu dapet berapa? 📊",
    "Pernah ga salah kirim bokep ke grup keluarga? Gimana rasanya? 😱",
    "Kalau ada malaikat pencatat coli, kira-kira bukunya udah tebel belum? 📖",
    "Kalau harus milih, coli pake tangan kanan atau tangan kiri? ✋🤚",
    "Pernah ga nonton bokep pake headset tapi colokan copot, terus kedengeran keras-keras? 🎧😂",
    "Kalau semua history browser kamu di-share ke grup ini, siapa yang paling kaget? 🌐",
    "Lebih milih coli ketahuan tetangga atau ketahuan guru ngaji? 😬",
    "Kalau ada jin bisa ngabulin 1 permintaan mesum, kamu minta apa? 🧞",
    "Kalau harus pilih pasangan dari grup ini buat roleplay nakal, siapa yang kamu pilih? 🎭",
    "Pernah ga pura-pura sakit biar bisa coli sendirian di rumah? 🤒",
    "Kalau ada aplikasi baca pikiran, hal pertama yang malu kalau ketahuan apa? 💭",
    "Kalau harus stop coli 1 tahun tapi dapet 1M, kamu sanggup ga? 💸",
    "Siapa di grup ini yang wajahnya polos tapi pikiran mesum? 😇👉😈",
    "Kalau kamu punya 3 keinginan jorok yang pasti terkabul, apa aja tuh? 😏🔥",
    "Lebih milih bokep Jepang atau bokep Barat? 🎥",
    "Kalau di hp-mu ada folder rahasia, isinya paling banyak apa? 📂",
    "Pernah ga mimpi nakal sama orang yang kamu benci? 😳",
    "Kalau ada kompetisi coli tercepat, kamu kira bisa juara berapa? 🏆",
    "Kalau emakmu tau seberapa sering kamu coli, kira-kira reaksinya gimana? 😭",
    "Siapa selebgram yang bikin kamu pengen buka IG tiap hari? 📸",
    "Kalau ada game rating mesum, kira-kira skor kamu berapa? 🎮",
    "Pernah ga kepergok buka bokep pas lagi sekolah/kampus? 📚",
    "Kalau harus pilih: coli tanpa suara atau coli sambil nyanyi dangdut? 🎶🤣",
    "Lebih milih tidur bareng temen mesum atau tidur sendirian di kuburan? 👻",
    "Kalau semua chat mesummu dipublish, siapa yang paling malu? 📲",
    "Pernah ga colinya pake barang aneh? Ceritain yang paling unik 🤣",
    "Kalau ada CCTV di kamar kamu, kira-kira berapa kali ketahuan coli seminggu? 📹",
    "Lebih milih ketahuan bokep history atau galeri penuh meme bokep? 😂",
    "Kalau harus pilih: nonton bokep di kelas atau di masjid? 😱",
    "Pernah ga colinya sampe ketiduran? 😴",
    "Kalau emakmu tiba-tiba masuk kamar, apa trikmu nutupin biar ga ketahuan? 🚪",
    "Kalau ada penghargaan 'raja coli', kira-kira kamu dapet peringkat berapa? 🏅",
    "Siapa di grup ini yang kayaknya diam-diam doyan bokep? 🤫",
    "Kalau bokep harus bayar tiap nonton, kira-kira kamu tekor berapa per bulan? 💳",
    "Pernah ga salah sebut nama artis bokep pas lagi ngobrol biasa? 😂",
    "Kalau harus pilih: coli tiap hari atau seks seminggu sekali? 🤔",
    "Kalau pacar/gebetanmu minta share history browser, berani kasih ga? 😅",
    "Pernah ga colinya pake imajinasi sama orang deket? 😳",
    "Kalau ada bot penghitung coli, kira-kira kamu udah berapa ribu kali? 📟",
    "Lebih milih ketahuan bokep sama adik atau sama bapak? 👀",
    "Kalau semua grup WA kamu dicek, grup mana yang paling mesum? 📱",
    "Siapa karakter game yang pernah bikin kamu mikir jorok? 🎮",
    "Pernah ga colinya di tempat ga wajar? (contoh: atap, kebun, sekolah) 🤣",
    "Kalau emakmu tau username twitter mesummu, gimana reaksi dia? 🐦",
    "Kalau ada sensor di tangan, kira-kira udah nyala berapa kali seminggu? 🔥",
    "Lebih milih coli pake sabun cair atau pake lotion? 🧴",
    "Pernah ga nonton bokep bareng temen? Reaksinya gimana? 😂",
    "Kalau harus pilih: coli di toilet pesawat atau di toilet kampus? ✈️🏫",
    "Siapa di grup ini yang paling kamu curigai punya folder rahasia bokep? 📂",
    "Kalau bot ini bisa kasih ranking 'tangan terkuat', kira-kira kamu juara ga? ✊",
    "Pernah ga ketiduran pas lagi nonton bokep? 📺",
    "Kalau emakmu nemuin file bokep, alasan apa yang kamu kasih? 🥴",
    "Kalau kamu harus ganti nama jadi nama artis bokep, pilih siapa? 🌟",
    "Lebih milih coli di siang bolong atau tengah malam? 🌞🌙",
    "Kalau ada aplikasi tracking coli, kira-kira notifikasimu sering bunyi ga? 📲",
    "Pernah ga kepikiran bokep pas lagi sholat/ibadah? 😬",
    "Kalau semua pikiran mesummu diputar di layar bioskop, siapa yang paling kamu takutin nonton? 🎬",
    "Kalau bokep dilarang seumur hidup, kira-kira kamu bisa survive ga? 🚫",
    "Siapa artis Indo yang paling sering masuk mimpi basahmu? 🇮🇩",
    "Pernah ga ketahuan buka bokep sama temen deket? Gimana reaksinya? 😂",
    "Kalau harus pilih: coli di kamar mandi umum atau di perpustakaan? 🏛️",
    "Lebih milih nyimpen bokep di laptop atau di HP? 💻📱",
    "Kalau emakmu tau seberapa banyak kuota habis buat bokep, kira-kira ngomel ga? 📶",
    "Pernah ga download bokep terus lupa hapus, ke-detect orang lain? 😱",
    "Kalau ada kartu member premium coli, kamu mau daftar ga? 💳",
    "Kalau semua orang tau fantasi nakalmu, siapa yang bakal ngejauh duluan? 😅",
    "Pernah ga ngaca sambil coli? 🤣",
    "Kalau bot ini bisa kasih prediksi umur, umur berapa kamu pensiun coli? ⏳",
    "Lebih milih coli 5x sehari atau ga coli sama sekali setahun? 🤯",
    "Kalau emakmu tau username IG fake mesummu, kira-kira gimana? 📸",
    "Pernah ga ketahuan colinya sama hewan peliharaanmu? 🐶🐱",
    "Kalau harus pilih: coli di kamar mandi kos atau di rooftop kos? 🏢",
    "Kalau semua riwayat colimu ditulis di buku, berapa jilid? 📚",
    "Kalau bokep jadi mata pelajaran sekolah, kira-kira nilai kamu A+ ga? 🅰️",
    "Siapa di grup ini yang paling cocok jadi duta bokep? 🤣",
    "Kalau kamu punya mesin waktu, siapa orang pertama yang pengen kamu intip pas lagi mandi? ⏳🚿"
  ]

export async function run({ self, rich }) {
  const result = pick(PERTANYAAN)
  const name = displayName(self)
  return rich.reply(`
<h2>${rich.emoji('sparkle')} TEBAK PIKIRANKU</h2>
<table bordered striped>
<tr><th>${rich.emoji('user')} Nama</th><td><b>${esc(name)}</b></td></tr>
<tr><th>${rich.emoji('question')} Mode</th><td><b>RANDOM QUESTION</b></td></tr>
</table>
<blockquote>${rich.emoji('sparkle')} ${esc(result)}</blockquote>
<footer>${rich.emoji('premium')} MEYMELL • FUN MODE</footer>`, {
    title: 'TEBAK PIKIRANKU',
    description: 'Ambil satu pertanyaan random dari fitur Tebak Pikiranku pada bot.js.'
  })
}

export default function register({ registry }) {
  registry.register('tebakpikiranku', run, {
    primary: 'tebakpikiranku',
    description: meta.description,
    usage: meta.usage,
    category: meta.category,
    emoji: meta.emoji
  })
}
