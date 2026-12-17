import { sendCatalogMedia, sendSound } from './_meymell_media.js'
export const meta = { title: "Tiktoknotnot", description: "Kirim media acak tiktoknotnot dari dataset source asli (10 URL).", usage: '{prefix}tiktoknotnot', category: "Video", emoji: 'premium', aliases: [] }
export default function register({registry}) {
  if (registry.get("tiktoknotnot")) return
  registry.register("tiktoknotnot", async (ctx) => {
    try {
      return await sendCatalogMedia(ctx, "tiktoknotnot")
    } catch (error) {
      const reason = String(error?.message || error || 'Gagal memproses media').slice(0, 180)
      return ctx.client.sendText(ctx.msg.chat.id, '❌ ' + reason, { replyTo: ctx.msg.id })
    }
  }, {primary: "tiktoknotnot", description: meta.description, category: meta.category, emoji: meta.emoji, usage: meta.usage})
}
