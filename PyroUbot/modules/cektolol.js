export const meta = {
  title: 'CEK TOLOL',
  description: 'Cek tingkat tolol random versi hiburan.',
  usage: '{prefix}cektolol',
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

const HASIL = [
    "Kamu 0% tolol ✅",
    "Kamu 10% tolol 🤔",
    "Kamu 25% tolol 😅",
    "Kamu 40% tolol 🤣",
    "Kamu 55% tolol 🙃",
    "Kamu 70% tolol 😂",
    "Kamu 85% tolol 🫠",
    "Kamu 100% tolol 💀",
    "Kamu bukan tolol, kamu jenius 🧠✨",
    "Tololmu Unlimited ♾️🤡"
  ]

export async function run({ self, rich }) {
  const result = pick(HASIL)
  const name = displayName(self)
  return rich.reply(`
<h2>${rich.emoji('sparkle')} CEK TOLOL</h2>
<table bordered striped>
<tr><th>${rich.emoji('user')} Nama</th><td><b>${esc(name)}</b></td></tr>
<tr><th>${rich.emoji('stats')} Status</th><td><b>RANDOM</b></td></tr>
</table>
<blockquote>${rich.emoji('sparkle')} ${esc(result)}</blockquote>
<footer>${rich.emoji('premium')} MEYMELL • FUN MODE</footer>`, {
    title: 'CEK TOLOL',
    description: 'Cek tingkat tolol random versi hiburan.'
  })
}

export default function register({ registry }) {
  registry.register('cektolol', run, {
    primary: 'cektolol',
    description: meta.description,
    usage: meta.usage,
    category: meta.category,
    emoji: meta.emoji
  })
}
