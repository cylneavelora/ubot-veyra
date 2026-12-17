import { sendCatalogMedia, sendSound } from './_meymell_media.js'
export const meta = { title: "Acumalaka", description: "Kirim klip sound acumalaka dari koleksi audio sumber.", usage: '{prefix}acumalaka', category: "Sound", emoji: 'premium', aliases: [] }
export default function register({registry}) {
  if (registry.get("acumalaka")) return
  registry.register("acumalaka", async (ctx) => {
    try {
      return await sendSound(ctx, "acumalaka")
    } catch (error) {
      const reason = String(error?.message || error || 'Gagal memproses media').slice(0, 180)
      return ctx.client.sendText(ctx.msg.chat.id, '❌ ' + reason, { replyTo: ctx.msg.id })
    }
  }, {primary: "acumalaka", description: meta.description, category: meta.category, emoji: meta.emoji, usage: meta.usage})
}
