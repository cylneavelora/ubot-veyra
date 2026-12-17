export const meta = {
  title: 'TEBAK MASA DEPAN',
  description: 'Ambil satu ramalan masa depan random dari bot.js.',
  usage: '{prefix}tebakmasadepan',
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

const RAMALAN = [
      // Cinta 💘
      "Kamu akan segera ketemu jodohmu 💘",
      "Ada seseorang diam-diam suka sama kamu 😳",
      "Hubunganmu akan semakin harmonis 💞",
      "Kamu akan ketemu mantan secara tak terduga 😅",
      "Ada yang akan ngajak kamu jalan minggu ini 🚶‍♂️🚶‍♀️",
      "Kamu akan dapat surat cinta virtual 💌",
      "Seseorang sedang merindukanmu 💭",

      // Rezeki 💰
      "Masa depanmu penuh dengan kekayaan 💰",
      "Kamu akan dapat rezeki tak terduga 🎁",
      "Dompetmu akan segera terisi tebal 💵",
      "Kamu akan dapat traktiran gratis 🍲",
      "Rezeki dari arah yang tidak disangka-sangka 💎",
      "Proyek besar akan segera datang 💼",

      // Karier 🚀
      "Kamu akan sukses di kariermu 🚀",
      "Kamu akan jadi panutan banyak orang 👑",
      "Usahamu akan berkembang pesat 📈",
      "Akan ada peluang besar dalam pekerjaanmu ✨",
      "Mimpi-mimpimu soal karier akan terwujud 🌟",
      "Kamu akan mendapatkan penghargaan 🏆",

      // Kesehatan 💊
      "Tubuhmu akan semakin sehat 💪",
      "Kamu akan menemukan semangat baru 🌄",
      "Tidurmu akan lebih nyenyak malam ini 😴",
      "Energi positif akan mengalir dalam dirimu 🔥",
      "Kamu akan terhindar dari penyakit 🙏",

      // Keberuntungan 🍀
      "Kamu akan menemukan uang di jalan 💵🍀",
      "Keberuntungan sedang menghampirimu ✨",
      "Angka keberuntunganmu adalah 7️⃣",
      "Kamu akan memenangkan sesuatu 🎲",
      "Hari ini adalah hari hoki kamu 🍀",
      "Apa yang kamu harapkan akan terwujud 🌠",

      // Kehidupan 🌟
      "Masa depanmu penuh dengan kebahagiaan 😊",
      "Kamu akan melakukan perjalanan jauh ✈️",
      "Kamu akan ketemu teman baru yang baik 🤝",
      "Kamu akan menemukan hobi baru 🎨",
      "Kamu akan jadi lebih dewasa secara emosi 🧘",
      "Ada kabar baik yang akan membuatmu tersenyum 📩",
      "Kamu akan menjadi orang yang lebih bijak 📚"
    ]

export async function run({ self, rich }) {
  const result = pick(RAMALAN)
  const name = displayName(self)
  return rich.reply(`
<h2>${rich.emoji('sparkle')} TEBAK MASA DEPAN</h2>
<table bordered striped>
<tr><th>${rich.emoji('user')} Nama</th><td><b>${esc(name)}</b></td></tr>
<tr><th>${rich.emoji('time')} Mode</th><td><b>RAMALAN RANDOM</b></td></tr>
</table>
<blockquote>${rich.emoji('sparkle')} ${esc(result)}</blockquote>
<footer>${rich.emoji('premium')} MEYMELL • FUN MODE</footer>`, {
    title: 'TEBAK MASA DEPAN',
    description: 'Ambil satu ramalan masa depan random dari bot.js.'
  })
}

export default function register({ registry }) {
  registry.register('tebakmasadepan', run, {
    primary: 'tebakmasadepan',
    description: meta.description,
    usage: meta.usage,
    category: meta.category,
    emoji: meta.emoji
  })
}
