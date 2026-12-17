export const meta = { title: 'Dare', description: 'Pertanyaan dare acak.', usage: '{prefix}dare', category: 'Fun', emoji: 'star' }
const FALLBACK = ['Kirim emoji favoritmu lima kali.', 'Buat pantun lucu dalam satu menit.', 'Sebutkan tiga hal baik tentang temanmu.', 'Nyanyikan satu bait lagu kesukaanmu.', 'Ganti foto profil selama lima menit (jika bersedia).']
export async function execute({ client, msg }) {
  let items = FALLBACK
  try {
    const response = await fetch('https://raw.githubusercontent.com/BochilTeam/database/master/kata-kata/dare.json', { signal: AbortSignal.timeout(10000) })
    if (response.ok) {
      const data = await response.json()
      if (Array.isArray(data)) { const found = data.filter(x => typeof x === 'string' && x.trim()); if (found.length) items = found }
    }
  } catch { /* fallback offline jika API tidak aktif */ }
  const item = items[Math.floor(Math.random() * items.length)]
  return client.sendText(msg.chat.id, '🎯 DARE\n\n'+item, { replyTo:msg.id })
}

export default function register({ registry }) {
  if (registry.get('dare')) return
  registry.register(['dare'], execute, { primary: 'dare', description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
