export const meta = {
  title: 'CEK CANTIK',
  description: 'Cek tingkat kecantikan random dari daftar bot.js.',
  usage: '{prefix}cekcantik',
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

const HASIL_CANTIK = [
  "100% Cantik natural 🌸",
  "98% Cantik mempesona ✨",
  "95% Cantik luar dalam 💎",
  "90% Cantik bikin klepek-klepek 💖",
  "85% Cantik tapi agak jutek 😏",
  "80% Cantik bikin iri tetangga 😍",
  "75% Cantik manis kayak gula 🍬",
  "70% Cantik tapi kadang ngeselin 🙈",
  "65% Cantik sederhana 🌼",
  "60% Cantik tapi low profile 🤍",
  "55% Cantik manis alami 🌹",
  "50% Cantik standar aja 😅",
  "45% Cantik dengan gaya unik 🦋",
  "40% Cantik beda dari yang lain 🌈",
  "35% Cantik kalau lagi dandan 💄",
  "30% Cantik kalau lagi senyum 😊",
  "25% Cantik karena inner beauty 🌟",
  "20% Cantik ala kadarnya 😆",
  "15% Cantik karena sikapnya 🤗",
  "10% Cantik karena filter kamera 📸",
  "5% Cantik seadanya 🤭",
  "0% Cantik, tapi hatinya baik 💕"
]

export async function run({ self, rich }) {
  const result = pick(HASIL_CANTIK)
  const name = displayName(self)
  return rich.reply(`
<h2>${rich.emoji('sparkle')} CEK CANTIK</h2>
<table bordered striped>
<tr><th>${rich.emoji('user')} Nama</th><td><b>${esc(name)}</b></td></tr>
<tr><th>${rich.emoji('stats')} Status</th><td><b>RANDOM</b></td></tr>
</table>
<blockquote>${rich.emoji('sparkle')} ${esc(result)}</blockquote>
<footer>${rich.emoji('premium')} MEYMELL • FUN MODE</footer>`, {
    title: 'CEK CANTIK',
    description: 'Cek tingkat kecantikan random dari daftar bot.js.'
  })
}

export default function register({ registry }) {
  registry.register('cekcantik', run, {
    primary: 'cekcantik',
    description: meta.description,
    usage: meta.usage,
    category: meta.category,
    emoji: meta.emoji
  })
}
