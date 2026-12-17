import { sendCatalogMedia, sendSound } from './_meymell_media.js'
export const meta = { title: "Rezakecap", description: "Kirim klip sound rezakecap dari koleksi audio sumber.", usage: '{prefix}rezakecap', category: "Sound", emoji: 'premium', aliases: [] }
export default function register({registry}) {
  if (registry.get("rezakecap")) return
  registry.register("rezakecap", async (ctx) => {
    try {
      return await sendSound(ctx, "rezakecap")
    } catch (error) {
      const reason = String(error?.message || error || 'Gagal memproses media').slice(0, 180)
      return ctx.client.sendText(ctx.msg.chat.id, '❌ ' + reason, { replyTo: ctx.msg.id })
    }
  }, {primary: "rezakecap", description: meta.description, category: meta.category, emoji: meta.emoji, usage: meta.usage})
}
