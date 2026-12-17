import { sendCatalogMedia, sendSound } from './_meymell_media.js'
export const meta = { title: "Randomhijab", description: "Kirim media acak randomhijab dari dataset source asli (45 URL).", usage: '{prefix}randomhijab', category: "Foto", emoji: 'premium', aliases: [] }
export default function register({registry}) {
  if (registry.get("randomhijab")) return
  registry.register("randomhijab", async (ctx) => {
    try {
      return await sendCatalogMedia(ctx, "randomhijab")
    } catch (error) {
      const reason = String(error?.message || error || 'Gagal memproses media').slice(0, 180)
      return ctx.client.sendText(ctx.msg.chat.id, '❌ ' + reason, { replyTo: ctx.msg.id })
    }
  }, {primary: "randomhijab", description: meta.description, category: meta.category, emoji: meta.emoji, usage: meta.usage})
}
