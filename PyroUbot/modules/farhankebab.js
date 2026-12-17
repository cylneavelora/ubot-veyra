import { sendCatalogMedia, sendSound } from './_meymell_media.js'
export const meta = { title: "Farhankebab", description: "Kirim klip sound farhankebab dari koleksi audio sumber.", usage: '{prefix}farhankebab', category: "Sound", emoji: 'premium', aliases: [] }
export default function register({registry}) {
  if (registry.get("farhankebab")) return
  registry.register("farhankebab", async (ctx) => {
    try {
      return await sendSound(ctx, "farhankebab")
    } catch (error) {
      const reason = String(error?.message || error || 'Gagal memproses media').slice(0, 180)
      return ctx.client.sendText(ctx.msg.chat.id, '❌ ' + reason, { replyTo: ctx.msg.id })
    }
  }, {primary: "farhankebab", description: meta.description, category: meta.category, emoji: meta.emoji, usage: meta.usage})
}
