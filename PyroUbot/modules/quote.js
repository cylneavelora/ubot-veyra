import { localQuote } from './_furina_fun.js'

export const meta = { title: "Quote", description: "Kutipan quote yang dipilih acak secara lokal.", usage: '{prefix}quote'+(" "), category: "Quotes", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  const names = ["quote", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("quote")) return
  registry.register(names, async (ctx) => {
    try { return await localQuote({...ctx,command:"quote"}, "quote"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "quote", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
