import { sendCatalogMedia, sendSound } from './_meymell_media.js'
export const meta = { title: "Mangkane53", description: "Kirim klip sound mangkane53 dari koleksi audio sumber.", usage: '{prefix}mangkane53', category: "Sound", emoji: 'premium', aliases: [] }
export default function register({registry}) {
  if (registry.get("mangkane53")) return
  registry.register("mangkane53", async (ctx) => {
    try {
      return await sendSound(ctx, "mangkane53")
    } catch (error) {
      const reason = String(error?.message || error || 'Gagal memproses media').slice(0, 180)
      return ctx.client.sendText(ctx.msg.chat.id, '❌ ' + reason, { replyTo: ctx.msg.id })
    }
  }, {primary: "mangkane53", description: meta.description, category: meta.category, emoji: meta.emoji, usage: meta.usage})
}
