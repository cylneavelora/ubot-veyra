export const meta = {
  title: 'CEK SISI BAIK',
  description: 'Cek sisi baik random versi hiburan.',
  usage: '{prefix}ceksisibaik',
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

const HASIL_BAIK = [
      "Penyayang banget ❤️",
      "Suka membantu orang 🤝",
      "Selalu sabar meski disakitin 😇",
      "Murah senyum 😊",
      "Pemaaf walau pernah disakiti 💖",
      "Rajin ibadah ⛪🕌",
      "Bisa bikin orang lain nyaman 😍",
      "Punya hati emas ✨",
      "Selalu support teman 🤗",
      "Nggak pernah lupa berterima kasih 🙏",
      "Rendah hati meski hebat 🌸",
      "Suka menolong tanpa pamrih 💫",
      "Bijaksana dalam mengambil keputusan 📖",
      "Pandai menghibur orang lain 😁",
      "Setia sama janji 🤞",
      "Tidak mudah iri sama orang lain 🌿",
      "Punya jiwa kepemimpinan 🔥",
      "Suka berbagi rejeki 💵",
      "Berpikiran positif ✨",
      "Selalu berusaha membuat bangga orang tua 💕",
      "Pandai menjaga rahasia 🔒",
      "Disukai banyak orang karena rendah hati 🤲",
      "Tidak suka menghakimi orang lain ⚖️",
      "Selalu menghormati orang tua 👪",
      "Tulus dalam berteman 🌺",
      "Suka memotivasi orang lain 🌟",
      "Cerdas sekaligus baik hati 🧠❤️",
      "Ramah sama siapa aja 🙌",
      "Nggak gampang marah 😌",
      "Penyemangat orang sekitar 🔥",
      "Hati penuh kasih sayang 🌹",
      "Nggak pernah tega melihat orang susah 😢",
      "Pandai menenangkan orang lain 🌈",
      "Suka tersenyum walau sedang sedih 💕",
      "Menjadi pendengar yang baik 👂",
      "Penyabar luar biasa 🕊️",
      "Suka memberi tanpa berharap balasan 🎁",
      "Penuh kasih dan perhatian 🫂",
      "Sosok inspiratif buat banyak orang 🌟",
      "Rendah hati walau punya segalanya 💎",
      "Suka membantu tanpa diminta 🤝",
      "Bersyukur atas hal kecil 🌿",
      "Selalu berdoa untuk kebaikan 🌙",
      "Menghargai waktu orang lain ⏳",
      "Berhati lembut 🪶",
      "Selalu mengutamakan kebahagiaan orang lain 💞",
      "Mudah mengikhlaskan 🌌",
      "Selalu optimis ☀️",
      "Sosok pekerja keras 💪",
      "Punya jiwa sosial tinggi 🌍",
      "Bisa dipercaya 100% 🔑",
      "Suka menyemangati orang yang jatuh 💐",
      "Sabar menghadapi masalah 🌊",
      "Nggak suka membicarakan keburukan orang 🚫",
      "Punya aura positif ✨",
      "Pandai menjaga persahabatan 🤝",
      "Mengutamakan keluarga 💒",
      "Selalu mengucap syukur 🙏",
      "Sosok yang bikin nyaman 🏡",
      "Menghargai setiap perbedaan 🌏",
      "Bisa diandalkan dalam situasi sulit 🛡️",
      "Berani jujur meski pahit 🍃"
    ]

export async function run({ self, rich }) {
  const result = pick(HASIL_BAIK)
  const name = displayName(self)
  return rich.reply(`
<h2>${rich.emoji('sparkle')} CEK SISI BAIK</h2>
<table bordered striped>
<tr><th>${rich.emoji('user')} Nama</th><td><b>${esc(name)}</b></td></tr>
<tr><th>${rich.emoji('check')} Mode</th><td><b>RANDOM</b></td></tr>
</table>
<blockquote>${rich.emoji('sparkle')} ${esc(result)}</blockquote>
<footer>${rich.emoji('premium')} MEYMELL • FUN MODE</footer>`, {
    title: 'CEK SISI BAIK',
    description: 'Cek sisi baik random versi hiburan.'
  })
}

export default function register({ registry }) {
  registry.register('ceksisibaik', run, {
    primary: 'ceksisibaik',
    description: meta.description,
    usage: meta.usage,
    category: meta.category,
    emoji: meta.emoji
  })
}
