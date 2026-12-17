// Port command dari FURINA V17 ke Telegram MTcute (Meymell).
import { sendNekosLife } from './_meymell_galeri.js'
export const meta = {
  title: "Goose",
  description: "Kirim gambar reaksi goose dari API nekos.life.",
  usage: '{prefix}goose'+"",
  category: "Anime Reaksi",
  emoji: "sparkle", hidden: false, aliases: []
}
export default function register({ registry }) {
  if (registry.get("goose")) return
  registry.register("goose", async (ctx) => {
    try { return await sendNekosLife(ctx,"goose") }
    catch (e) {
      const err = String(e?.message || e || 'Kesalahan tidak diketahui').slice(0,200)
      return ctx.client.sendText(ctx.msg.chat.id,'❌ ' + err, { replyTo: ctx.msg.id })
    }
  }, { primary: "goose", description: meta.description, category: meta.category, emoji: meta.emoji, usage: meta.usage })
}
