import { sendCatalogMedia, sendSound } from './_meymell_media.js'
export const meta = { title: "Animenekopic", description: "Kirim media acak animenekopic dari dataset source asli (100 URL).", usage: '{prefix}animenekopic', category: "Foto", emoji: 'premium', aliases: [] }
export default function register({registry}) {
  if (registry.get("animenekopic")) return
  registry.register("animenekopic", async (ctx) => {
    try {
      return await sendCatalogMedia(ctx, "animenekopic")
    } catch (error) {
      const reason = String(error?.message || error || 'Gagal memproses media').slice(0, 180)
      return ctx.client.sendText(ctx.msg.chat.id, '❌ ' + reason, { replyTo: ctx.msg.id })
    }
  }, {primary: "animenekopic", description: meta.description, category: meta.category, emoji: meta.emoji, usage: meta.usage})
}
