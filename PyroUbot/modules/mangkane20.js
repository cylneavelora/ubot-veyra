import { sendCatalogMedia, sendSound } from './_meymell_media.js'
export const meta = { title: "Mangkane20", description: "Kirim klip sound mangkane20 dari koleksi audio sumber.", usage: '{prefix}mangkane20', category: "Sound", emoji: 'premium', aliases: [] }
export default function register({registry}) {
  if (registry.get("mangkane20")) return
  registry.register("mangkane20", async (ctx) => {
    try {
      return await sendSound(ctx, "mangkane20")
    } catch (error) {
      const reason = String(error?.message || error || 'Gagal memproses media').slice(0, 180)
      return ctx.client.sendText(ctx.msg.chat.id, '❌ ' + reason, { replyTo: ctx.msg.id })
    }
  }, {primary: "mangkane20", description: meta.description, category: meta.category, emoji: meta.emoji, usage: meta.usage})
}
