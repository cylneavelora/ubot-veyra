import { infoApi } from './_furina_online.js'

export const meta = { title: "Gempa", description: "Info gempa terbaru dari BMKG resmi.", usage: '{prefix}gempafurina'+(" "), category: "Info", emoji: "status", aliases: [] }
export default function register({ registry }) {
  const names = ["gempafurina", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("gempafurina")) return
  registry.register(names, async (ctx) => {
    try { return await infoApi({...ctx,command:"gempafurina"}, "gempa"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "gempafurina", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
