import { sendCatalogMedia, sendSound } from './_meymell_media.js'
export const meta = { title: "Mangkane1", description: "Kirim klip sound mangkane1 dari koleksi audio sumber.", usage: '{prefix}mangkane1', category: "Sound", emoji: 'premium', aliases: [] }
export default function register({registry}) {
  if (registry.get("mangkane1")) return
  registry.register("mangkane1", async (ctx) => {
    try {
      return await sendSound(ctx, "mangkane1")
    } catch (error) {
      const reason = String(error?.message || error || 'Gagal memproses media').slice(0, 180)
      return ctx.client.sendText(ctx.msg.chat.id, '❌ ' + reason, { replyTo: ctx.msg.id })
    }
  }, {primary: "mangkane1", description: meta.description, category: meta.category, emoji: meta.emoji, usage: meta.usage})
}
