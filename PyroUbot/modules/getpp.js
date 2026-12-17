/**
 * .getpp — Ambil foto profil user Telegram
 */
import { InputMedia } from '@mtcute/node'

export const meta = {
  title: 'Get Profile Photo',
  description: 'Ambil foto profil user (reply / @username / id).',
  usage: '{prefix}getpp [reply|@user|id]',
  category: 'Tools',
  emoji: 'user',
  aliases: ['pp', 'getfoto']
}

export async function execute(ctx) {
  const { client, msg } = ctx
  const prefix = ctx.prefix || '.'
  let user = null
  try {
    const replied = await client.getReplyTo(msg).catch(() => null)
    if (replied) {
      try { user = await replied.getCompleteSender() } catch { user = replied.sender }
    }
  } catch {}
  const arg = String(ctx.rawArgs || '').trim()
  if (!user && arg) {
    try { user = await client.getUser(arg) } catch {}
  }
  if (!user) {
    try { user = await client.getMe() } catch {}
  }
  if (!user) return client.sendText(msg.chat.id, `Contoh: ${prefix}getpp @username`, { replyTo: msg.id })

  try {
    let buf = null
    if (user.photo && typeof client.downloadAsBuffer === 'function') {
      try { buf = Buffer.from(await client.downloadAsBuffer(user.photo.big ?? user.photo)) } catch {}
    }
    if (!buf && typeof client.getProfilePhotos === 'function') {
      const photos = await client.getProfilePhotos(user, { limit: 1 })
      const first = Array.isArray(photos) ? photos[0] : photos?.photos?.[0]
      if (first) buf = Buffer.from(await client.downloadAsBuffer(first))
    }
    if (!buf || !buf.length) return client.sendText(msg.chat.id, '❌ Foto profil kosong / disembunyikan.', { replyTo: msg.id })
    const name = user.username ? '@' + user.username : (user.displayName || user.firstName || user.id)
    return client.sendMedia(msg.chat.id, InputMedia.photo(buf, { fileName: 'pp.jpg' }), {
      replyTo: msg.id,
      caption: `PP: ${name}`
    })
  } catch (e) {
    return client.sendText(msg.chat.id, `❌ ${String(e?.message || e).slice(0, 160)}`, { replyTo: msg.id })
  }
}

export default function register({ registry }) {
  if (registry.get('getpp')) return
  registry.register(['getpp', 'pp', 'getfoto'], execute, {
    primary: 'getpp', title: meta.title, description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji, aliases: meta.aliases
  })
}
