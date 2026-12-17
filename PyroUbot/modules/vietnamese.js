import { sendCatalogMedia, sendSound } from './_meymell_media.js'
export const meta = { title: "Vietnamese", description: "Kirim media acak vietnamese dari dataset source asli (5 URL).", usage: '{prefix}vietnamese', category: "Foto", emoji: 'premium', aliases: [] }
export default function register({registry}) {
  if (registry.get("vietnamese")) return
  registry.register("vietnamese", async (ctx) => {
    try {
      return await sendCatalogMedia(ctx, "vietnamese")
    } catch (error) {
      const reason = String(error?.message || error || 'Gagal memproses media').slice(0, 180)
      return ctx.client.sendText(ctx.msg.chat.id, '❌ ' + reason, { replyTo: ctx.msg.id })
    }
  }, {primary: "vietnamese", description: meta.description, category: meta.category, emoji: meta.emoji, usage: meta.usage})
}
