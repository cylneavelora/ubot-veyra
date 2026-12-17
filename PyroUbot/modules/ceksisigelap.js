export const meta = {
  title: 'CEK SISI GELAP',
  description: 'Cek sisi gelap random versi hiburan.',
  usage: '{prefix}ceksisigelap',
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

const HASIL_GELAP = [
    "⚫ Kamu punya sifat manipulatif tanpa sadar",
    "⚫ Kamu suka menyimpan dendam lama",
    "⚫ Kadang kamu menikmatinya saat orang lain gagal",
    "⚫ Kamu punya sisi dingin yang jarang orang tahu",
    "⚫ Kamu mudah iri dengan pencapaian orang lain",
    "⚫ Kamu bisa tega jika merasa disakiti duluan",
    "⚫ Kamu sering mengabaikan perasaan orang lain",
    "⚫ Kamu punya sifat egois yang cukup kuat",
    "⚫ Kamu suka menyalahkan orang lain diam-diam",
    "⚫ Kamu gampang kehilangan kendali saat marah",
    "⚫ Kamu bisa berpura-pura baik di depan orang",
    "⚫ Kamu sering menutup diri dari semua orang",
    "⚫ Kamu tega meninggalkan orang yang peduli padamu",
    "⚫ Kamu punya sisi ambisius yang bisa merugikan orang lain",
    "⚫ Kamu bisa jadi dingin seperti es saat sakit hati",
    "⚫ Kamu sering menyembunyikan rahasia besar",
    "⚫ Kamu punya sisi yang suka menguji orang lain",
    "⚫ Kamu bisa tega memanfaatkan kelemahan orang",
    "⚫ Kamu lebih mementingkan dirimu sendiri",
    "⚫ Kadang kamu menikmati drama dalam hidup orang lain",
    "⚫ Kamu punya sisi gelap yang membuatmu sulit percaya orang lain",
    "⚫ Kamu sering pura-pura kuat padahal hatimu rapuh",
    "⚫ Kamu bisa bersikap manipulatif saat terdesak",
    "⚫ Kamu suka melihat orang lain kesulitan diam-diam",
    "⚫ Kamu tega membiarkan orang lain tersakiti",
    "⚫ Kamu mudah cemburu tanpa alasan jelas",
    "⚫ Kamu suka menyimpan rahasia berbahaya",
    "⚫ Kamu bisa tiba-tiba menghilang dari orang terdekat",
    "⚫ Kamu tega bersikap dingin meski tahu orang butuh bantuan",
    "⚫ Kamu bisa tega berkhianat jika itu menguntungkanmu",
    "⚫ Kamu punya sifat licik yang jarang terlihat",
    "⚫ Kamu suka membicarakan orang lain di belakang",
    "⚫ Kamu tega memanfaatkan kebaikan orang lain",
    "⚫ Kamu sering membuat orang lain merasa bersalah padahal bukan salah mereka",
    "⚫ Kamu punya sisi pendendam yang dalam",
    "⚫ Kamu kadang sengaja membuat orang lain cemburu",
    "⚫ Kamu suka menguji kesetiaan orang lain dengan cara kejam",
    "⚫ Kamu bisa tega meninggalkan orang tanpa alasan jelas",
    "⚫ Kamu sering mengabaikan perasaanmu sendiri sampai hancur",
    "⚫ Kamu bisa pura-pura peduli padahal tidak",
    "⚫ Kamu tega membiarkan orang lain salah paham tentangmu",
    "⚫ Kamu sering membuat keputusan dingin tanpa memikirkan akibat",
    "⚫ Kamu punya sisi gelap yang hanya muncul saat sendirian",
    "⚫ Kamu suka membiarkan orang lain jatuh untuk melihat siapa yang bangkit",
    "⚫ Kamu bisa menjadi sangat posesif",
    "⚫ Kamu tega menyakiti hati orang yang benar-benar sayang padamu",
    "⚫ Kamu punya kebiasaan menyembunyikan sisi burukmu rapat-rapat",
    "⚫ Kamu sering mengabaikan kesalahanmu sendiri"
  ]

export async function run({ self, rich }) {
  const result = pick(HASIL_GELAP)
  const name = displayName(self)
  return rich.reply(`
<h2>${rich.emoji('sparkle')} CEK SISI GELAP</h2>
<table bordered striped>
<tr><th>${rich.emoji('user')} Nama</th><td><b>${esc(name)}</b></td></tr>
<tr><th>${rich.emoji('warning')} Mode</th><td><b>RANDOM</b></td></tr>
</table>
<blockquote>${rich.emoji('sparkle')} ${esc(result)}</blockquote>
<footer>${rich.emoji('premium')} MEYMELL • FUN MODE</footer>`, {
    title: 'CEK SISI GELAP',
    description: 'Cek sisi gelap random versi hiburan.'
  })
}

export default function register({ registry }) {
  registry.register('ceksisigelap', run, {
    primary: 'ceksisigelap',
    description: meta.description,
    usage: meta.usage,
    category: meta.category,
    emoji: meta.emoji
  })
}
