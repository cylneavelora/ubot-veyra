import { sendCatalogMedia, sendSound } from './_meymell_media.js'
export const meta = { title: "Mangkane47", description: "Kirim klip sound mangkane47 dari koleksi audio sumber.", usage: '{prefix}mangkane47', category: "Sound", emoji: 'premium', aliases: [] }
export default function register({registry}) {
  if (registry.get("mangkane47")) return
  registry.register("mangkane47", async (ctx) => {
    try {
      return await sendSound(ctx, "mangkane47")
    } catch (error) {
      const reason = String(error?.message || error || 'Gagal memproses media').slice(0, 180)
      return ctx.client.sendText(ctx.msg.chat.id, '❌ ' + reason, { replyTo: ctx.msg.id })
    }
  }, {primary: "mangkane47", description: meta.description, category: meta.category, emoji: meta.emoji, usage: meta.usage})
}
