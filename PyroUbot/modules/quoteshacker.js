import { localQuote } from './_furina_fun.js'

export const meta = { title: "Quoteshacker", description: "Kutipan quoteshacker yang dipilih acak secara lokal.", usage: '{prefix}quoteshacker'+(" "), category: "Quotes", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  const names = ["quoteshacker", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("quoteshacker")) return
  registry.register(names, async (ctx) => {
    try { return await localQuote({...ctx,command:"quoteshacker"}, "quoteshacker"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "quoteshacker", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
