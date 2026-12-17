import { sendCatalogMedia, sendSound } from './_meymell_media.js'
export const meta = { title: "Husbu", description: "Kirim media acak husbu dari dataset source asli (100 URL).", usage: '{prefix}husbu', category: "Foto", emoji: 'premium', aliases: [] }
export default function register({registry}) {
  if (registry.get("husbu")) return
  registry.register("husbu", async (ctx) => {
    try {
      return await sendCatalogMedia(ctx, "husbu")
    } catch (error) {
      const reason = String(error?.message || error || 'Gagal memproses media').slice(0, 180)
      return ctx.client.sendText(ctx.msg.chat.id, '❌ ' + reason, { replyTo: ctx.msg.id })
    }
  }, {primary: "husbu", description: meta.description, category: meta.category, emoji: meta.emoji, usage: meta.usage})
}
