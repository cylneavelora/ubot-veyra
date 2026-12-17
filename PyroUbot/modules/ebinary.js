import { transformText } from './_furina_text.js'

export const meta = { title: "Ebinary", description: "Olahan teks ebinary untuk Telegram.", usage: '{prefix}ebinary'+(" <teks>"), category: "Teks", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  const names = ["ebinary", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("ebinary")) return
  registry.register(names, async (ctx) => {
    try { return await transformText({...ctx,command:"ebinary"}, "ebinary"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "ebinary", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
