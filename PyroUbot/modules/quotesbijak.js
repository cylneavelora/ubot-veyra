import { localQuote } from './_furina_fun.js'

export const meta = { title: "Quotesbijak", description: "Kutipan quotesbijak yang dipilih acak secara lokal.", usage: '{prefix}quotesbijak'+(" "), category: "Quotes", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  const names = ["quotesbijak", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("quotesbijak")) return
  registry.register(names, async (ctx) => {
    try { return await localQuote({...ctx,command:"quotesbijak"}, "quotesbijak"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "quotesbijak", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
