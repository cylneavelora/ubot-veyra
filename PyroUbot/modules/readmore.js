export const meta = {
  title: 'Readmore',
  description: 'Buat teks spoiler / read more Telegram.',
  usage: '{prefix}readmore teks1 | teks2',
  category: 'Tools',
  emoji: 'text',
  aliases: ['spoiler', 'more']
}
export async function execute(ctx) {
  const raw = String(ctx.rawArgs || '')
  if (!raw.includes('|')) {
    return ctx.client.sendText(ctx.msg.chat.id, `Contoh: ${ctx.prefix || '.'}readmore Judul | isi tersembunyi`, { replyTo: ctx.msg.id })
  }
  const [a, ...rest] = raw.split('|')
  const b = rest.join('|')
  // Telegram spoiler entity via ||markdown|| or HTML <tg-spoiler>
  const html = `${a.trim()} <tg-spoiler>${b.trim()}</tg-spoiler>`
  try {
    return await ctx.client.sendText(ctx.msg.chat.id, html, { replyTo: ctx.msg.id, parseMode: 'html' })
  } catch {
    return ctx.client.sendText(ctx.msg.chat.id, `${a.trim()}\n\n${b.trim()}`, { replyTo: ctx.msg.id })
  }
}
export default function register({ registry }) {
  if (registry.get('readmore')) return
  registry.register(['readmore','spoiler','more'], execute, { primary: 'readmore', ...meta })
}
