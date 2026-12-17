import { localQuote } from './_furina_fun.js'

export const meta = { title: "Quotesgombal", description: "Kutipan quotesgombal yang dipilih acak secara lokal.", usage: '{prefix}quotesgombal'+(" "), category: "Quotes", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  const names = ["quotesgombal", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("quotesgombal")) return
  registry.register(names, async (ctx) => {
    try { return await localQuote({...ctx,command:"quotesgombal"}, "quotesgombal"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "quotesgombal", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
