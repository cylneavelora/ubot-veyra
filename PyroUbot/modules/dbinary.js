import { transformText } from './_furina_text.js'

export const meta = { title: "Dbinary", description: "Olahan teks dbinary untuk Telegram.", usage: '{prefix}dbinary'+(" <teks>"), category: "Teks", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  const names = ["dbinary", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("dbinary")) return
  registry.register(names, async (ctx) => {
    try { return await transformText({...ctx,command:"dbinary"}, "dbinary"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "dbinary", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
