import { sendCatalogMedia, sendSound } from './_meymell_media.js'
export const meta = { title: "Tiktoksantuy", description: "Kirim media acak tiktoksantuy dari dataset source asli (28 URL).", usage: '{prefix}tiktoksantuy', category: "Video", emoji: 'premium', aliases: [] }
export default function register({registry}) {
  if (registry.get("tiktoksantuy")) return
  registry.register("tiktoksantuy", async (ctx) => {
    try {
      return await sendCatalogMedia(ctx, "tiktoksantuy")
    } catch (error) {
      const reason = String(error?.message || error || 'Gagal memproses media').slice(0, 180)
      return ctx.client.sendText(ctx.msg.chat.id, '❌ ' + reason, { replyTo: ctx.msg.id })
    }
  }, {primary: "tiktoksantuy", description: meta.description, category: meta.category, emoji: meta.emoji, usage: meta.usage})
}
