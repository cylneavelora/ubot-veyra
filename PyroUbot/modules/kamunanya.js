import { sendCatalogMedia, sendSound } from './_meymell_media.js'
export const meta = { title: "Kamunanya", description: "Kirim klip sound kamunanya dari koleksi audio sumber.", usage: '{prefix}kamunanya', category: "Sound", emoji: 'premium', aliases: [] }
export default function register({registry}) {
  if (registry.get("kamunanya")) return
  registry.register("kamunanya", async (ctx) => {
    try {
      return await sendSound(ctx, "kamunanya")
    } catch (error) {
      const reason = String(error?.message || error || 'Gagal memproses media').slice(0, 180)
      return ctx.client.sendText(ctx.msg.chat.id, '❌ ' + reason, { replyTo: ctx.msg.id })
    }
  }, {primary: "kamunanya", description: meta.description, category: meta.category, emoji: meta.emoji, usage: meta.usage})
}
