import { infoApi } from './_furina_online.js'

export const meta = { title: "Earthquake", description: "Info gempa terbaru dari BMKG resmi.", usage: '{prefix}earthquake'+(" "), category: "Info", emoji: "status", aliases: [] }
export default function register({ registry }) {
  const names = ["earthquake", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("earthquake")) return
  registry.register(names, async (ctx) => {
    try { return await infoApi({...ctx,command:"earthquake"}, "gempa"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "earthquake", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
