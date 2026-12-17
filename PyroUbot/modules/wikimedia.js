import { infoApi } from './_furina_online.js'

export const meta = { title: "Wikimedia", description: "Cari file gambar Wikimedia Commons.", usage: '{prefix}wikimedia'+(" <kata kunci>"), category: "Info", emoji: "info", aliases: [] }
export default function register({ registry }) {
  const names = ["wikimedia", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("wikimedia")) return
  registry.register(names, async (ctx) => {
    try { return await infoApi({...ctx,command:"wikimedia"}, "wikimedia"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "wikimedia", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
