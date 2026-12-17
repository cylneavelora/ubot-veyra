// Port command dari FURINA V17 ke Telegram MTcute (Meymell).
import { sendNekosLife } from './_meymell_galeri.js'
export const meta = {
  title: "Gecg",
  description: "Kirim gambar reaksi gecg dari API nekos.life.",
  usage: '{prefix}gecg'+"",
  category: "Anime Reaksi",
  emoji: "sparkle", hidden: false, aliases: []
}
export default function register({ registry }) {
  if (registry.get("gecg")) return
  registry.register("gecg", async (ctx) => {
    try { return await sendNekosLife(ctx,"gecg") }
    catch (e) {
      const err = String(e?.message || e || 'Kesalahan tidak diketahui').slice(0,200)
      return ctx.client.sendText(ctx.msg.chat.id,'❌ ' + err, { replyTo: ctx.msg.id })
    }
  }, { primary: "gecg", description: meta.description, category: meta.category, emoji: meta.emoji, usage: meta.usage })
}
