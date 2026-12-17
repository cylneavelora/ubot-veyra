import { sendCatalogMedia, sendSound } from './_meymell_media.js'
export const meta = { title: "Tiktokghea", description: "Kirim media acak tiktokghea dari dataset source asli (22 URL).", usage: '{prefix}tiktokghea', category: "Video", emoji: 'premium', aliases: [] }
export default function register({registry}) {
  if (registry.get("tiktokghea")) return
  registry.register("tiktokghea", async (ctx) => {
    try {
      return await sendCatalogMedia(ctx, "tiktokghea")
    } catch (error) {
      const reason = String(error?.message || error || 'Gagal memproses media').slice(0, 180)
      return ctx.client.sendText(ctx.msg.chat.id, '❌ ' + reason, { replyTo: ctx.msg.id })
    }
  }, {primary: "tiktokghea", description: meta.description, category: meta.category, emoji: meta.emoji, usage: meta.usage})
}
