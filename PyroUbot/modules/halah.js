import { transformText } from './_furina_text.js'

export const meta = { title: "Halah", description: "Olahan teks halah untuk Telegram.", usage: '{prefix}halah'+(" <teks>"), category: "Teks", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  const names = ["halah", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("halah")) return
  registry.register(names, async (ctx) => {
    try { return await transformText({...ctx,command:"halah"}, "halah"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "halah", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
