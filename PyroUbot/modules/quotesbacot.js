import { localQuote } from './_furina_fun.js'

export const meta = { title: "Quotesbacot", description: "Kutipan quotesbacot yang dipilih acak secara lokal.", usage: '{prefix}quotesbacot'+(" "), category: "Quotes", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  const names = ["quotesbacot", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("quotesbacot")) return
  registry.register(names, async (ctx) => {
    try { return await localQuote({...ctx,command:"quotesbacot"}, "quotesbacot"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "quotesbacot", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
