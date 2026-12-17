import { sendCatalogMedia, sendSound } from './_meymell_media.js'
export const meta = { title: "Randomboy", description: "Kirim media acak randomboy dari dataset source asli (99 URL).", usage: '{prefix}randomboy', category: "Foto", emoji: 'premium', aliases: [] }
export default function register({registry}) {
  if (registry.get("randomboy")) return
  registry.register("randomboy", async (ctx) => {
    try {
      return await sendCatalogMedia(ctx, "randomboy")
    } catch (error) {
      const reason = String(error?.message || error || 'Gagal memproses media').slice(0, 180)
      return ctx.client.sendText(ctx.msg.chat.id, '❌ ' + reason, { replyTo: ctx.msg.id })
    }
  }, {primary: "randomboy", description: meta.description, category: meta.category, emoji: meta.emoji, usage: meta.usage})
}
