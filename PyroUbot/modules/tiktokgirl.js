import { sendCatalogMedia, sendSound } from './_meymell_media.js'
export const meta = { title: "Tiktokgirl", description: "Kirim media acak tiktokgirl dari dataset source asli (213 URL).", usage: '{prefix}tiktokgirl', category: "Video", emoji: 'premium', aliases: [] }
export default function register({registry}) {
  if (registry.get("tiktokgirl")) return
  registry.register("tiktokgirl", async (ctx) => {
    try {
      return await sendCatalogMedia(ctx, "tiktokgirl")
    } catch (error) {
      const reason = String(error?.message || error || 'Gagal memproses media').slice(0, 180)
      return ctx.client.sendText(ctx.msg.chat.id, '❌ ' + reason, { replyTo: ctx.msg.id })
    }
  }, {primary: "tiktokgirl", description: meta.description, category: meta.category, emoji: meta.emoji, usage: meta.usage})
}
