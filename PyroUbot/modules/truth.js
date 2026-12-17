export const meta = { title: 'Truth', description: 'Pertanyaan truth acak.', usage: '{prefix}truth', category: 'Fun', emoji: 'star' }
const FALLBACK = ['Pernah bohong agar tidak dimarahi?', 'Apa hal yang paling kamu sesali tahun ini?', 'Siapa orang yang paling kamu percayai?', 'Apa kebiasaanmu yang ingin kamu ubah?', 'Pernah menyukai seseorang diam-diam?']
export async function execute({ client, msg }) {
  let items = FALLBACK
  try {
    const response = await fetch('https://raw.githubusercontent.com/BochilTeam/database/master/kata-kata/truth.json', { signal: AbortSignal.timeout(10000) })
    if (response.ok) {
      const data = await response.json()
      if (Array.isArray(data)) { const found = data.filter(x => typeof x === 'string' && x.trim()); if (found.length) items = found }
    }
  } catch { /* fallback offline jika API tidak aktif */ }
  const item = items[Math.floor(Math.random() * items.length)]
  return client.sendText(msg.chat.id, '🎲 TRUTH\n\n'+item, { replyTo:msg.id })
}

export default function register({ registry }) {
  if (registry.get('truth')) return
  registry.register(['truth'], execute, { primary: 'truth', description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
