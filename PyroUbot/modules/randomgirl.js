import { sendCatalogMedia, sendSound } from './_meymell_media.js'
export const meta = { title: "Randomgirl", description: "Kirim media acak randomgirl dari dataset source asli (133 URL).", usage: '{prefix}randomgirl', category: "Foto", emoji: 'premium', aliases: [] }
export default function register({registry}) {
  if (registry.get("randomgirl")) return
  registry.register("randomgirl", async (ctx) => {
    try {
      return await sendCatalogMedia(ctx, "randomgirl")
    } catch (error) {
      const reason = String(error?.message || error || 'Gagal memproses media').slice(0, 180)
      return ctx.client.sendText(ctx.msg.chat.id, '❌ ' + reason, { replyTo: ctx.msg.id })
    }
  }, {primary: "randomgirl", description: meta.description, category: meta.category, emoji: meta.emoji, usage: meta.usage})
}
