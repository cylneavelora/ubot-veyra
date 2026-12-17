import { transformText } from './_furina_text.js'

export const meta = { title: "Fliptext", description: "Olahan teks fliptext untuk Telegram.", usage: '{prefix}fliptext'+(" <teks>"), category: "Teks", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  const names = ["fliptext", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("fliptext")) return
  registry.register(names, async (ctx) => {
    try { return await transformText({...ctx,command:"fliptext"}, "fliptext"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "fliptext", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
