import { localQuote } from './_furina_fun.js'

export const meta = { title: "Quotesmotivasi", description: "Kutipan quotesmotivasi yang dipilih acak secara lokal.", usage: '{prefix}quotesmotivasi'+(" "), category: "Quotes", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  const names = ["quotesmotivasi", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("quotesmotivasi")) return
  registry.register(names, async (ctx) => {
    try { return await localQuote({...ctx,command:"quotesmotivasi"}, "quotesmotivasi"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "quotesmotivasi", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
