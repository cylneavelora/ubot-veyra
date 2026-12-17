import { sendCatalogMedia, sendSound } from './_meymell_media.js'
export const meta = { title: "Animewaifupic", description: "Kirim media acak animewaifupic dari dataset source asli (296 URL).", usage: '{prefix}animewaifupic', category: "Foto", emoji: 'premium', aliases: [] }
export default function register({registry}) {
  if (registry.get("animewaifupic")) return
  registry.register("animewaifupic", async (ctx) => {
    try {
      return await sendCatalogMedia(ctx, "animewaifupic")
    } catch (error) {
      const reason = String(error?.message || error || 'Gagal memproses media').slice(0, 180)
      return ctx.client.sendText(ctx.msg.chat.id, '❌ ' + reason, { replyTo: ctx.msg.id })
    }
  }, {primary: "animewaifupic", description: meta.description, category: meta.category, emoji: meta.emoji, usage: meta.usage})
}
