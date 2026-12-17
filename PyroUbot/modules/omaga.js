import { sendCatalogMedia, sendSound } from './_meymell_media.js'
export const meta = { title: "Omaga", description: "Kirim klip sound omaga dari koleksi audio sumber.", usage: '{prefix}omaga', category: "Sound", emoji: 'premium', aliases: [] }
export default function register({registry}) {
  if (registry.get("omaga")) return
  registry.register("omaga", async (ctx) => {
    try {
      return await sendSound(ctx, "omaga")
    } catch (error) {
      const reason = String(error?.message || error || 'Gagal memproses media').slice(0, 180)
      return ctx.client.sendText(ctx.msg.chat.id, '❌ ' + reason, { replyTo: ctx.msg.id })
    }
  }, {primary: "omaga", description: meta.description, category: meta.category, emoji: meta.emoji, usage: meta.usage})
}
