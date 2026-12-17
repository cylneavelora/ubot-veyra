import { sendCatalogMedia, sendSound } from './_meymell_media.js'
export const meta = { title: "Tiktokkayes", description: "Kirim media acak tiktokkayes dari dataset source asli (6 URL).", usage: '{prefix}tiktokkayes', category: "Video", emoji: 'premium', aliases: [] }
export default function register({registry}) {
  if (registry.get("tiktokkayes")) return
  registry.register("tiktokkayes", async (ctx) => {
    try {
      return await sendCatalogMedia(ctx, "tiktokkayes")
    } catch (error) {
      const reason = String(error?.message || error || 'Gagal memproses media').slice(0, 180)
      return ctx.client.sendText(ctx.msg.chat.id, '❌ ' + reason, { replyTo: ctx.msg.id })
    }
  }, {primary: "tiktokkayes", description: meta.description, category: meta.category, emoji: meta.emoji, usage: meta.usage})
}
