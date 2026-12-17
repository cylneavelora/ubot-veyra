// Port command dari FURINA V17 ke Telegram MTcute (Meymell).
import { sendCharacter } from './_meymell_galeri.js'
export const meta = {
  title: "Yuki",
  description: "Kirim gambar bertema yuki; ambil dari katalog asli, alternatif Wikimedia Commons bila tersedia.",
  usage: '{prefix}yuki'+"",
  category: "Anime",
  emoji: "star", hidden: false, aliases: []
}
export default function register({ registry }) {
  if (registry.get("yuki")) return
  registry.register("yuki", async (ctx) => {
    try { return await sendCharacter(ctx,"yuki") }
    catch (e) {
      const err = String(e?.message || e || 'Kesalahan tidak diketahui').slice(0,200)
      return ctx.client.sendText(ctx.msg.chat.id,'❌ ' + err, { replyTo: ctx.msg.id })
    }
  }, { primary: "yuki", description: meta.description, category: meta.category, emoji: meta.emoji, usage: meta.usage })
}
