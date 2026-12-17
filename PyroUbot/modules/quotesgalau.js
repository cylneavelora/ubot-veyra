import { localQuote } from './_furina_fun.js'

export const meta = { title: "Quotesgalau", description: "Kutipan quotesgalau yang dipilih acak secara lokal.", usage: '{prefix}quotesgalau'+(" "), category: "Quotes", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  const names = ["quotesgalau", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("quotesgalau")) return
  registry.register(names, async (ctx) => {
    try { return await localQuote({...ctx,command:"quotesgalau"}, "quotesgalau"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "quotesgalau", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
