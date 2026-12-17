// Port command dari FURINA V17 ke Telegram MTcute (Meymell).
import { sendCharacter } from './_meymell_galeri.js'
export const meta = {
  title: "Tsunade",
  description: "Kirim gambar bertema tsunade; ambil dari katalog asli, alternatif Wikimedia Commons bila tersedia.",
  usage: '{prefix}tsunade'+"",
  category: "Anime",
  emoji: "star", hidden: false, aliases: []
}
export default function register({ registry }) {
  if (registry.get("tsunade")) return
  registry.register("tsunade", async (ctx) => {
    try { return await sendCharacter(ctx,"tsunade") }
    catch (e) {
      const err = String(e?.message || e || 'Kesalahan tidak diketahui').slice(0,200)
      return ctx.client.sendText(ctx.msg.chat.id,'❌ ' + err, { replyTo: ctx.msg.id })
    }
  }, { primary: "tsunade", description: meta.description, category: meta.category, emoji: meta.emoji, usage: meta.usage })
}
