// Port command dari FURINA V17 ke Telegram MTcute (Meymell).
import { sendCharacter } from './_meymell_galeri.js'
export const meta = {
  title: "Yotsuba",
  description: "Kirim gambar bertema yotsuba; ambil dari katalog asli, alternatif Wikimedia Commons bila tersedia.",
  usage: '{prefix}yotsuba'+"",
  category: "Anime",
  emoji: "star", hidden: false, aliases: []
}
export default function register({ registry }) {
  if (registry.get("yotsuba")) return
  registry.register("yotsuba", async (ctx) => {
    try { return await sendCharacter(ctx,"yotsuba") }
    catch (e) {
      const err = String(e?.message || e || 'Kesalahan tidak diketahui').slice(0,200)
      return ctx.client.sendText(ctx.msg.chat.id,'❌ ' + err, { replyTo: ctx.msg.id })
    }
  }, { primary: "yotsuba", description: meta.description, category: meta.category, emoji: meta.emoji, usage: meta.usage })
}
