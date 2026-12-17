// Port command dari FURINA V17 ke Telegram MTcute (Meymell).
import { sendCharacter } from './_meymell_galeri.js'
export const meta = {
  title: "Pentol",
  description: "Kirim gambar bertema pentol; ambil dari katalog asli, alternatif Wikimedia Commons bila tersedia.",
  usage: '{prefix}pentol'+"",
  category: "Anime",
  emoji: "star", hidden: false, aliases: []
}
export default function register({ registry }) {
  if (registry.get("pentol")) return
  registry.register("pentol", async (ctx) => {
    try { return await sendCharacter(ctx,"pentol") }
    catch (e) {
      const err = String(e?.message || e || 'Kesalahan tidak diketahui').slice(0,200)
      return ctx.client.sendText(ctx.msg.chat.id,'❌ ' + err, { replyTo: ctx.msg.id })
    }
  }, { primary: "pentol", description: meta.description, category: meta.category, emoji: meta.emoji, usage: meta.usage })
}
