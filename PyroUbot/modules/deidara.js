// Port command dari FURINA V17 ke Telegram MTcute (Meymell).
import { sendCharacter } from './_meymell_galeri.js'
export const meta = {
  title: "Deidara",
  description: "Kirim gambar bertema deidara; ambil dari katalog asli, alternatif Wikimedia Commons bila tersedia.",
  usage: '{prefix}deidara'+"",
  category: "Anime",
  emoji: "star", hidden: false, aliases: []
}
export default function register({ registry }) {
  if (registry.get("deidara")) return
  registry.register("deidara", async (ctx) => {
    try { return await sendCharacter(ctx,"deidara") }
    catch (e) {
      const err = String(e?.message || e || 'Kesalahan tidak diketahui').slice(0,200)
      return ctx.client.sendText(ctx.msg.chat.id,'❌ ' + err, { replyTo: ctx.msg.id })
    }
  }, { primary: "deidara", description: meta.description, category: meta.category, emoji: meta.emoji, usage: meta.usage })
}
