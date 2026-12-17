export const meta = {
  title: 'SIFAT MASA KECILKU',
  description: 'Cek sifat masa kecil random versi hiburan.',
  usage: '{prefix}sifatmasakecilku',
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

const SIFAT_MASA_KECIL = [
  "👶 Waktu kecil kamu sering nangis keras cuma gara-gara balon meletus 🎈😭",
  "👶 Kamu dulu suka nyuri gorengan emak tetangga, lalu pura-pura jadi ninja biar gak ketahuan 🥷😂",
  "👶 Pas kecil kamu kalau jatuh bukannya nangis, malah ketawa kayak lagi nonton lawak 🤣",
  "👶 Katanya dulu kalau makan bubur, kamu aduk sampai buburnya berubah jadi 'lumpur Lapindo' 🥣💀",
  "👶 Kamu kecil sering bikin orang tua kaget karena hobi sembunyi di lemari kayak Doraemon 📦🤣",
  "👶 Waktu kecil kamu pernah nangis cuma karena sendalnya ketukar sama sandal tetangga 👡😭",
  "👶 Kamu bocil paling jago sulap: bisa ngilangin uang jajan dalam 0,2 detik 🪄😂",
  "👶 Katanya kamu dulu suka tidur di posisi aneh, mirip logo yoga tingkat dewa 🧘‍♂️🤣",
  "👶 Kamu kecil kalau mandi gaya freestyle, butterfly, sampai gaya batu tenggelam 🏊‍♀️💦",
  "👶 Waktu kecil, setiap dikasih mainan baru, 5 menit langsung rusak… kamu calon 'tester mainan' sejati 🧸⚡",
  "👶 Kamu dulu sering salah manggil orang: manggil tukang sayur pake sebutan 'mama' 🤭🥬",
  "👶 Katanya kamu bocil paling jago kentut sambil senyum sok polos 🤣💨",
  "👶 Kamu dulu suka nyolong mic pas hajatan dan nyanyi lagu nggak jelas 🎤😂",
  "👶 Pas kecil kamu pernah kabur dari rumah, padahal cuma ngumpet di bawah kasur 🛏️🤣",
  "👶 Kamu bocil yang setiap kali jatuh bilang 'ga sakit kok', tapi hatinya rapuh 💔😂",
  "👶 Waktu kecil kamu suka curhat sama kipas angin biar suaranya jadi autotune 🎶😂",
  "👶 Kamu bocil paling drama: jatuh dikit langsung pingsan kayak sinetron 😵📺",
  "👶 Katanya dulu kalau tidur suka sambil ketawa, orang tua sampai mikir kamu habis nonton stand-up di mimpi 🤣💤",
  "👶 Kamu kecil kalau nangis suaranya bisa tembus satu RT, kayak alarm kebakaran 🚨😭",
  "👶 Kamu bocil paling gaul, punya HP mainan tapi pura-pura lagi nelpon presiden 📱😂",
  "👶 Waktu kecil kamu sering kabur pake sepeda roda tiga, feeling explorer banget 🚲🤣",
  "👶 Kamu bocil yang tiap pipis suka nembak ke arah random, efek air mancur nasional ⛲😂",
  "👶 Katanya dulu kamu suka gigit sandal sampai jadi seni abstrak 👡🎨",
  "👶 Kamu bocil paling kreatif, pernah bikin 'masakan' dari tanah, batu, dan daun 🌿🍲",
  "👶 Waktu kecil kamu sering nyanyi lagu iklan TV dengan penuh perasaan 📺🎶",
  "👶 Kamu bocil paling jago tidur di mana aja, bahkan di ember cucian 🪣😂",
  "👶 Katanya dulu kamu kalau naik motor mainan pura-pura ngebut sambil teriak 'ngenggggg' 🏍️🤣",
  "👶 Kamu bocil yang tiap kali nangis, ujung-ujungnya dikasih permen biar diem 🍭😂",
  "👶 Kamu kecil suka nempel di kipas angin biar rambutmu jadi anime mode 💨🤣",
  "👶 Waktu kecil kamu sering pura-pura sakit biar gak sekolah, padahal mau main layangan 🪁😂",
  "👶 Kamu bocil paling legend, pernah mandi hujan sambil nyanyi kayak konser alam 🌧️🎤",
  "👶 Waktu kecil kamu suka nyolong sabun mandi terus mainin kayak slime 🧼😂",
  "👶 Kamu bocil yang hobinya nangis kalo nggak dibeliin ciki 😭🍟",
  "👶 Katanya kamu dulu suka ngupil terus dilempar ke tembok kayak ninja star 🤧😂",
  "👶 Kamu bocil paling jago rebutan kursi plastik pas acara keluarga 🪑🤣",
  "👶 Waktu kecil kamu pernah nangis gara-gara kartun favorit dimatiin bapak 😭📺",
  "👶 Kamu bocil yang suka pakai bantal guling kayak senjata ninja 🥷🛏️",
  "👶 Katanya kamu dulu suka tidur sambil ngemut remote TV 📺😂",
  "👶 Kamu bocil paling centil, suka pake bedak sampe mirip hantu 👻🤣",
  "👶 Waktu kecil kamu suka nangis gara-gara nggak bisa buka permen sendiri 🍬😭",
  "👶 Kamu bocil paling hobi main hujan, padahal abis itu sakit pilek 🤧🌧️",
  "👶 Katanya kamu kecil sering gigit kabel charger dikira ciki 😅⚡",
  "👶 Kamu bocil legend, pernah masuk got gara-gara ngejar kucing 🐱😂",
  "👶 Waktu kecil kamu suka main pasir sampai baju berubah warna 🏖️🤣",
  "👶 Kamu bocil paling jago bikin coretan di tembok rumah kayak seniman 🎨😂",
  "👶 Katanya kamu dulu suka pakai ember jadi helm, feeling Power Ranger 🪣🦸‍♂️",
  "👶 Kamu bocil paling hobi kejar ayam, tapi selalu kalah sama ayam 🐔🤣",
  "👶 Waktu kecil kamu suka nyolong uang receh terus beli permen karet 🍬😂",
  "👶 Kamu bocil paling jago nangis kalo liat orang makan es krim sendirian 🍦😭",
  "👶 Katanya kamu dulu suka bikin drama nangis biar dibeliin mainan 🤣🧸",
  "👶 Kamu bocil paling kreatif, bikin masakan dari odol dan tanah 🌱😂",
  "👶 Waktu kecil kamu suka masuk kardus dan pura-pura jadi transformer 📦🤖",
]

export async function run({ self, rich }) {
  const result = pick(SIFAT_MASA_KECIL)
  const name = displayName(self)
  return rich.reply(`
<h2>${rich.emoji('sparkle')} SIFAT MASA KECILKU</h2>
<table bordered striped>
<tr><th>${rich.emoji('user')} Nama</th><td><b>${esc(name)}</b></td></tr>
<tr><th>${rich.emoji('info')} Hasil</th><td><b>RANDOM</b></td></tr>
</table>
<blockquote>${rich.emoji('sparkle')} ${esc(result)}</blockquote>
<footer>${rich.emoji('premium')} MEYMELL • FUN MODE</footer>`, {
    title: 'SIFAT MASA KECILKU',
    description: 'Cek sifat masa kecil random versi hiburan.'
  })
}

export default function register({ registry }) {
  registry.register('sifatmasakecilku', run, {
    primary: 'sifatmasakecilku',
    description: meta.description,
    usage: meta.usage,
    category: meta.category,
    emoji: meta.emoji
  })
}
