import { sendCatalogMedia, sendSound } from './_meymell_media.js'
export const meta = { title: "Mangkane5", description: "Kirim klip sound mangkane5 dari koleksi audio sumber.", usage: '{prefix}mangkane5', category: "Sound", emoji: 'premium', aliases: [] }
export default function register({registry}) {
  if (registry.get("mangkane5")) return
  registry.register("mangkane5", async (ctx) => {
    try {
      return await sendSound(ctx, "mangkane5")
    } catch (error) {
      const reason = String(error?.message || error || 'Gagal memproses media').slice(0, 180)
      return ctx.client.sendText(ctx.msg.chat.id, '❌ ' + reason, { replyTo: ctx.msg.id })
    }
  }, {primary: "mangkane5", description: meta.description, category: meta.category, emoji: meta.emoji, usage: meta.usage})
}
