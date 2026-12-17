import { infoApi } from './_furina_online.js'

export const meta = { title: "Tinyurl", description: "Buat URL singkat melalui is.gd.", usage: '{prefix}tinyurl'+(" <url>"), category: "Tools", emoji: "link", aliases: [] }
export default function register({ registry }) {
  const names = ["tinyurl", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("tinyurl")) return
  registry.register(names, async (ctx) => {
    try { return await infoApi({...ctx,command:"tinyurl"}, "tinyurl"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "tinyurl", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
