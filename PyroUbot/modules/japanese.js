import { sendCatalogMedia, sendSound } from './_meymell_media.js'
export const meta = { title: "Japanese", description: "Kirim media acak japanese dari dataset source asli (18 URL).", usage: '{prefix}japanese', category: "Foto", emoji: 'premium', aliases: [] }
export default function register({registry}) {
  if (registry.get("japanese")) return
  registry.register("japanese", async (ctx) => {
    try {
      return await sendCatalogMedia(ctx, "japanese")
    } catch (error) {
      const reason = String(error?.message || error || 'Gagal memproses media').slice(0, 180)
      return ctx.client.sendText(ctx.msg.chat.id, '❌ ' + reason, { replyTo: ctx.msg.id })
    }
  }, {primary: "japanese", description: meta.description, category: meta.category, emoji: meta.emoji, usage: meta.usage})
}
