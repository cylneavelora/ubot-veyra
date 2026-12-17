export const meta = {
  title: 'Cek Ganteng',
  description: 'Cek persentase ganteng random versi hiburan.',
  usage: '{prefix}cekganteng',
  category: 'Gabut',
  emoji: 'star'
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

const LEVELS = [
      "🪞 Wajahmu bikin kaca minder",
      "😎 Kamu 100% Ganteng Paripurna",
      "🔥 Gantengmu bisa bakar hati mantan",
      "🥶 Ganteng tapi dingin kayak es batu",
      "🐸 Mirip katak, tapi tetep unik",
      "😂 Ganteng tapi receh banget",
      "👑 Raja Ganteng sejagad raya",
      "🦸‍♂️ Ganteng superhero KW",
      "🙈 Gantengnya ketutupan sifat jelek",
      "🤡 Ganteng bohongan (editan kamera)",
      "🧛‍♂️ Ganteng tapi mirip vampir",
      "🐒 Mirip monyet tapi ada pesonanya",
      "🫣 Gantengnya kebanyakan filter kamera",
      "👽 Ganteng alien luar angkasa",
      "🕶️ Ganteng misterius, bikin penasaran",
      "🎭 Ganteng kalau pake topeng aja",
      "🦁 Ganteng garang kayak singa",
      "🐼 Ganteng imut kayak panda",
      "💀 Gantengnya bikin orang takut",
      "✨ Ganteng limited edition, cuma kamu yang punya"
    ]

export async function run({ self, rich }) {
  const name = displayName(self)
  const persentase = Math.floor(Math.random() * 101)
  const result = pick(LEVELS)
  return rich.reply(`
<h2>${rich.emoji('star')} CEK GANTENG</h2>
<table bordered striped>
<tr><th>${rich.emoji('user')} Nama</th><td><b>${esc(name)}</b></td></tr>
<tr><th>${rich.emoji('stats')} Persentase</th><td><b>${persentase}%</b></td></tr>
</table>
<blockquote>${rich.emoji('sparkle')} ${esc(result)}</blockquote>`, {
    title: 'Cek Ganteng', description: `${persentase}%`
  })
}

export default function register({ registry }) {
  registry.register('cekganteng', run, {
    primary: 'cekganteng',
    description: meta.description,
    usage: meta.usage,
    category: meta.category,
    emoji: meta.emoji
  })
}
