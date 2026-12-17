import { localQuote } from './_furina_fun.js'

export const meta = { title: "Quotes", description: "Kutipan quotes yang dipilih acak secara lokal.", usage: '{prefix}quotesfurina'+(" "), category: "Quotes", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  const names = ["quotesfurina", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("quotesfurina")) return
  registry.register(names, async (ctx) => {
    try { return await localQuote({...ctx,command:"quotesfurina"}, "quotes"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "quotesfurina", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
