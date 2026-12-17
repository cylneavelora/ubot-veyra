// Port command dari FURINA V17 ke Telegram MTcute (Meymell).
import { sendGallery } from './_meymell_galeri.js'
export const meta = {
  title: "Couplepp",
  description: "Kirim gambar acak couplepp dari dataset FURINA V17 asli.",
  usage: '{prefix}couplepp'+"",
  category: "Foto",
  emoji: "star", hidden: false, aliases: []
}
export default function register({ registry }) {
  if (registry.get("couplepp")) return
  registry.register("couplepp", async (ctx) => {
    try { return await sendGallery(ctx,"couplepp") }
    catch (e) {
      const err = String(e?.message || e || 'Kesalahan tidak diketahui').slice(0,200)
      return ctx.client.sendText(ctx.msg.chat.id,'❌ ' + err, { replyTo: ctx.msg.id })
    }
  }, { primary: "couplepp", description: meta.description, category: meta.category, emoji: meta.emoji, usage: meta.usage })
}
