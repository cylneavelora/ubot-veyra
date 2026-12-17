import { sendCatalogMedia, sendSound } from './_meymell_media.js'
export const meta = { title: "Malay", description: "Kirim media acak malay dari dataset source asli (22 URL).", usage: '{prefix}malay', category: "Foto", emoji: 'premium', aliases: [] }
export default function register({registry}) {
  if (registry.get("malay")) return
  registry.register("malay", async (ctx) => {
    try {
      return await sendCatalogMedia(ctx, "malay")
    } catch (error) {
      const reason = String(error?.message || error || 'Gagal memproses media').slice(0, 180)
      return ctx.client.sendText(ctx.msg.chat.id, '❌ ' + reason, { replyTo: ctx.msg.id })
    }
  }, {primary: "malay", description: meta.description, category: meta.category, emoji: meta.emoji, usage: meta.usage})
}
