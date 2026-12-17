// Port command dari FURINA V17 ke Telegram MTcute (Meymell).
import { sendCharacter } from './_meymell_galeri.js'
export const meta = {
  title: "Doraemon",
  description: "Kirim gambar bertema doraemon; ambil dari katalog asli, alternatif Wikimedia Commons bila tersedia.",
  usage: '{prefix}doraemon'+"",
  category: "Anime",
  emoji: "star", hidden: false, aliases: []
}
export default function register({ registry }) {
  if (registry.get("doraemon")) return
  registry.register("doraemon", async (ctx) => {
    try { return await sendCharacter(ctx,"doraemon") }
    catch (e) {
      const err = String(e?.message || e || 'Kesalahan tidak diketahui').slice(0,200)
      return ctx.client.sendText(ctx.msg.chat.id,'❌ ' + err, { replyTo: ctx.msg.id })
    }
  }, { primary: "doraemon", description: meta.description, category: meta.category, emoji: meta.emoji, usage: meta.usage })
}
