import { sendCatalogMedia, sendSound } from './_meymell_media.js'
export const meta = { title: "Thai", description: "Kirim media acak thai dari dataset source asli (19 URL).", usage: '{prefix}thai', category: "Foto", emoji: 'premium', aliases: [] }
export default function register({registry}) {
  if (registry.get("thai")) return
  registry.register("thai", async (ctx) => {
    try {
      return await sendCatalogMedia(ctx, "thai")
    } catch (error) {
      const reason = String(error?.message || error || 'Gagal memproses media').slice(0, 180)
      return ctx.client.sendText(ctx.msg.chat.id, '❌ ' + reason, { replyTo: ctx.msg.id })
    }
  }, {primary: "thai", description: meta.description, category: meta.category, emoji: meta.emoji, usage: meta.usage})
}
