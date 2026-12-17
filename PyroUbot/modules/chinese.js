import { sendCatalogMedia, sendSound } from './_meymell_media.js'
export const meta = { title: "Chinese", description: "Kirim media acak chinese dari dataset source asli (92 URL).", usage: '{prefix}chinese', category: "Foto", emoji: 'premium', aliases: [] }
export default function register({registry}) {
  if (registry.get("chinese")) return
  registry.register("chinese", async (ctx) => {
    try {
      return await sendCatalogMedia(ctx, "chinese")
    } catch (error) {
      const reason = String(error?.message || error || 'Gagal memproses media').slice(0, 180)
      return ctx.client.sendText(ctx.msg.chat.id, '❌ ' + reason, { replyTo: ctx.msg.id })
    }
  }, {primary: "chinese", description: meta.description, category: meta.category, emoji: meta.emoji, usage: meta.usage})
}
