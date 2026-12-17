import { sendCatalogMedia, sendSound } from './_meymell_media.js'
export const meta = { title: "Siuu", description: "Kirim klip sound siuu dari koleksi audio sumber.", usage: '{prefix}siuu', category: "Sound", emoji: 'premium', aliases: [] }
export default function register({registry}) {
  if (registry.get("siuu")) return
  registry.register("siuu", async (ctx) => {
    try {
      return await sendSound(ctx, "siuu")
    } catch (error) {
      const reason = String(error?.message || error || 'Gagal memproses media').slice(0, 180)
      return ctx.client.sendText(ctx.msg.chat.id, '❌ ' + reason, { replyTo: ctx.msg.id })
    }
  }, {primary: "siuu", description: meta.description, category: meta.category, emoji: meta.emoji, usage: meta.usage})
}
