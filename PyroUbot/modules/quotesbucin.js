import { localQuote } from './_furina_fun.js'

export const meta = { title: "Quotesbucin", description: "Kutipan quotesbucin yang dipilih acak secara lokal.", usage: '{prefix}quotesbucin'+(" "), category: "Quotes", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  const names = ["quotesbucin", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("quotesbucin")) return
  registry.register(names, async (ctx) => {
    try { return await localQuote({...ctx,command:"quotesbucin"}, "quotesbucin"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "quotesbucin", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
