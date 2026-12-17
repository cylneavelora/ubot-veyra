import { sendCatalogMedia, sendSound } from './_meymell_media.js'
export const meta = { title: "Mangkane51", description: "Kirim klip sound mangkane51 dari koleksi audio sumber.", usage: '{prefix}mangkane51', category: "Sound", emoji: 'premium', aliases: [] }
export default function register({registry}) {
  if (registry.get("mangkane51")) return
  registry.register("mangkane51", async (ctx) => {
    try {
      return await sendSound(ctx, "mangkane51")
    } catch (error) {
      const reason = String(error?.message || error || 'Gagal memproses media').slice(0, 180)
      return ctx.client.sendText(ctx.msg.chat.id, '❌ ' + reason, { replyTo: ctx.msg.id })
    }
  }, {primary: "mangkane51", description: meta.description, category: meta.category, emoji: meta.emoji, usage: meta.usage})
}
