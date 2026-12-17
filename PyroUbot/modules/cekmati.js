export const meta = {
  title: 'Cek Mati',
  description: 'Ramalan kematian random versi hiburan dari bot.js.',
  usage: '{prefix}cekmati',
  category: 'Gabut',
  emoji: 'warning'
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

const REASONS = [
  "tertabrak bajaj nyelonong 🚖",
  "keracunan sambal level neraka 🌶️",
  "ketawa kebanyakan liat meme 🤣",
  "ketiban baju kotor numpuk 🧺",
  "kehabisan kuota pas lagi asik 📱",
  "dijebak janji diskon 99% 💸",
  "gagal ngopi pagi hari ☕",
  "kelelahan joget TikTok 💃",
  "diseruduk kambing tetangga 🐐",
  "terpeleset odading mang oleh 🍞",
  "kelelep minum es teh jumbo 🧋",
  "tersedak kerupuk pas lomba 17-an 🇮🇩",
  "terjebak di lift sama tukang jual parfum 🚪",
  "kebanyakan scroll reels sampe HP panas 🔥",
  "diculik alien gara-gara terlalu ganteng/cantik 👽",
  "ditiban jemuran besi pas angin ribut 🌪️",
  "kesandung kabel charger pas lari 🪫",
  "kegencet pintu angkot pas buru-buru 🚐",
  "kelelep di kolam renang karet depan rumah 🏊",
  "kebanyakan makan mie instan sampe jadi mie hidup 🍜",
  "jatoh dari motor pas lagi gaya freestyle 🏍️",
  "dipatok angsa tetangga yang dendam 🦢",
  "ketiban galon isi ulang 19 liter 💧",
  "kesetrum colokan 3 cabang abal-abal 🔌",
  "ketiban tumpukan tugas numpuk 📚",
  "kepeleset minyak goreng di dapur 🍳",
  "diseruduk kambing kurban pas 10 Dzulhijjah 🐏",
  "ngantuk pas rapat zoom, gak bangun lagi 💤",
  "kejebak di kamar mandi karena gagang pintu copot 🚪",
  "jatoh gara-gara sandung ujung karpet 🏠",
  "kejatuhan buah kelapa di pantai 🥥",
  "diserang kucing tetangga yang over power 🐈",
  "tersedak ciki pedas waktu lagi maraton film 🍿",
  "tewas karena kaget liat saldo rekening Rp 0 💀",
  "kelelep di ember pas cuci kaki 🪣",
  "ditempeleng sandal jepit legend 👡",
  "tenggelam dalam lautan kenangan mantan 💔",
  "kejatuhan spanduk kampanye pas angin kencang 🏴",
  "hilang arah gara-gara GPS muter-muter 🗺️",
  "kegencet tukang sayur pakai gerobak 🛒",
  "tersangkut pintu otomatis mall 🚪",
  "kebanyakan es batu, badan langsung jadi kulkas 🧊",
  "terjebak di wahana komedi putar sampe pingsan 🎡",
  "ketiban drone bocil balap liar ✈️",
  "kebanyakan rebahan jadi fosil 🦴",
  "tertabrak sepeda onthel kakek-kakek 🚲",
  "keserempet becak bertenaga turbo 🛺",
  "ketiban helm proyek dari langit ⛑️",
  "tersengat lebah galau 🐝",
  "ketiban mie ayam gerobakan 🍲",
  "kebanyakan karaoke dangdut koplo sampe gosong 🎤",
  "tewas gara-gara panik liat kecoa terbang 🪳",
  "kebanyakan minum kopi, jantung balap liar 🏎️",
  "ketiban kipas angin pas lagi tidur 💨",
  "kepleset sabun mandi 🧼",
  "terjebak di kasur empuk, ga bisa bangun 🛏️",
  "tersedak odading mang oleh 🍩",
  "kecemplung got pas main hp 🚷",
  "diseruduk bebek pasar 🦆",
  "ketiban pintu lemari yang jebol 🚪",
  "keseret arus kolam renang hotel 🏊‍♂️",
  "kelelep bakso jumbo pas makan buru-buru 🍡",
  "ketiban speaker hajatan dangdut 🔊",
  "kepeleset es krim cair 🍦",
  "ketiban hp sendiri pas rebahan 📱",
  "keserempet ibu-ibu naik motor tanpa lampu 🚨",
  "tumbang gara-gara balon gas meletus 🎈",
  "ditimpuk sandal swallow legend 🩴",
  "kecemplung ember cat pas renovasi 🎨",
  "ketiban galon dispenser jatoh 💦",
  "kepeleset mie ayam jatoh di jalan 🍜",
  "terlilit charger hp kayak ular 🐍",
  "tersedak ciki meletus 🌶️",
  "kejebak tangga eskalator macet 🛗",
  "tersambar petasan bocil 🔥",
  "kejatuhan layangan putus 🎏",
  "tumbang gara-gara nonton drama kebanyakan 🎬",
  "kelelep teh poci jumbo 🍵",
  "kegencet pintu KRL 🚆",
  "terjebak di kursi goyang sampe patah 🪑",
  "kebanyakan ngemil ciki, badan jadi ciki hidup 🍟",
  "ditabrak mobil odong-odong 🚍",
  "ketiban bola voli di pantai 🏐",
  "tersandung kabel mic hajatan 🎤",
  "ditiban rak piring roboh 🍽️",
  "disenggol becak turbo 🚴",
  "tewas karena kaget tagihan listrik 💡",
  "tertabrak motor scoopy bocil racing 🛵",
  "ketiban gas elpiji 3kg 💚",
  "terjebak di lift mall pas mati lampu 🔦",
  "kesandung tali jemuran 🧵",
  "jatoh dari kursi lipat 🪑",
  "kebanyakan minum boba, jadi mutiara hidup 🧋",
  "diseruduk rusa kebun binatang 🦌",
  "ditiban kardus Indomie 📦",
  "tersedak roti tawar kering 🍞",
  "ketiban remote TV pas dilempar 💻",
  "kebanyakan makan kerupuk, tenggorokan seret 🥨",
  "kejebak di angkot penuh 💺",
  "tumbang gara-gara nyamuk over power 🦟",
]

function generateDeath(userId) {
  const now = new Date()
  const seed = (Number(userId || 0) + Date.now()) % 999999
  const rndAge = Math.floor((seed % 80) + 18)
  const rndExtra = Math.floor((seed * 12345) % 365)
  const death = new Date(now)
  death.setFullYear(now.getFullYear() + rndAge)
  death.setDate(death.getDate() + rndExtra)
  const daysLeft = Math.floor((death - now) / (1000 * 60 * 60 * 24))
  const reason = REASONS[Math.floor(seed % REASONS.length)]
  return { death, age: rndAge, daysLeft, reason }
}

export async function run({ self, rich }) {
  const name = displayName(self)
  const { death, age, daysLeft, reason } = generateDeath(self?.id)
  const date = death.toISOString().split('T')[0]
  return rich.reply(`
<h2>${rich.emoji('warning')} RAMALAN KEMATIAN</h2>
<table bordered striped>
<tr><th>${rich.emoji('user')} Nama</th><td><b>${esc(name)}</b></td></tr>
<tr><th>${rich.emoji('time')} Tanggal</th><td><code>${esc(date)}</code></td></tr>
<tr><th>${rich.emoji('stats')} Umur</th><td><b>${age} tahun</b></td></tr>
<tr><th>${rich.emoji('time')} Sisa Hari</th><td><b>${daysLeft} hari</b></td></tr>
<tr><th>${rich.emoji('warning')} Penyebab</th><td>${esc(reason)}</td></tr>
</table>
<blockquote>${rich.emoji('info')} Ini cuma hiburan/random, jangan dipercaya sebagai prediksi nyata.</blockquote>`, {
    title: 'Cek Mati',
    description: 'Ramalan random untuk hiburan'
  })
}

export default function register({ registry }) {
  registry.register('cekmati', run, {
    primary: 'cekmati',
    description: meta.description,
    usage: meta.usage,
    category: meta.category,
    emoji: meta.emoji
  })
}
