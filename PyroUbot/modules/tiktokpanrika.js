import { sendCatalogMedia, sendSound } from './_meymell_media.js'
export const meta = { title: "Tiktokpanrika", description: "Kirim media acak tiktokpanrika dari dataset source asli (20 URL).", usage: '{prefix}tiktokpanrika', category: "Video", emoji: 'premium', aliases: [] }
export default function register({registry}) {
  if (registry.get("tiktokpanrika")) return
  registry.register("tiktokpanrika", async (ctx) => {
    try {
      return await sendCatalogMedia(ctx, "tiktokpanrika")
    } catch (error) {
      const reason = String(error?.message || error || 'Gagal memproses media').slice(0, 180)
      return ctx.client.sendText(ctx.msg.chat.id, '❌ ' + reason, { replyTo: ctx.msg.id })
    }
  }, {primary: "tiktokpanrika", description: meta.description, category: meta.category, emoji: meta.emoji, usage: meta.usage})
}
