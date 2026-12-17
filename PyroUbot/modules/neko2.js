// Port command dari FURINA V17 ke Telegram MTcute (Meymell).
import { sendGallery } from './_meymell_galeri.js'
export const meta = {
  title: "Neko2",
  description: "Kirim gambar acak neko2 dari dataset FURINA V17 asli.",
  usage: '{prefix}neko2'+"",
  category: "Foto",
  emoji: "star", hidden: false, aliases: []
}
export default function register({ registry }) {
  if (registry.get("neko2")) return
  registry.register("neko2", async (ctx) => {
    try { return await sendGallery(ctx,"neko2") }
    catch (e) {
      const err = String(e?.message || e || 'Kesalahan tidak diketahui').slice(0,200)
      return ctx.client.sendText(ctx.msg.chat.id,'❌ ' + err, { replyTo: ctx.msg.id })
    }
  }, { primary: "neko2", description: meta.description, category: meta.category, emoji: meta.emoji, usage: meta.usage })
}
