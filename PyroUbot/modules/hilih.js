import { transformText } from './_furina_text.js'

export const meta = { title: "Hilih", description: "Olahan teks hilih untuk Telegram.", usage: '{prefix}hilih'+(" <teks>"), category: "Teks", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  const names = ["hilih", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("hilih")) return
  registry.register(names, async (ctx) => {
    try { return await transformText({...ctx,command:"hilih"}, "hilih"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "hilih", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
