import { sendCatalogMedia, sendSound } from './_meymell_media.js'
export const meta = { title: "Anjay", description: "Kirim klip sound anjay dari koleksi audio sumber.", usage: '{prefix}anjay', category: "Sound", emoji: 'premium', aliases: [] }
export default function register({registry}) {
  if (registry.get("anjay")) return
  registry.register("anjay", async (ctx) => {
    try {
      return await sendSound(ctx, "anjay")
    } catch (error) {
      const reason = String(error?.message || error || 'Gagal memproses media').slice(0, 180)
      return ctx.client.sendText(ctx.msg.chat.id, '❌ ' + reason, { replyTo: ctx.msg.id })
    }
  }, {primary: "anjay", description: meta.description, category: meta.category, emoji: meta.emoji, usage: meta.usage})
}
