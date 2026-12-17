// Port command dari FURINA V17 ke Telegram MTcute (Meymell).
import { sendNekosLife } from './_meymell_galeri.js'
export const meta = {
  title: "Fox_girl",
  description: "Kirim gambar reaksi fox_girl dari API nekos.life.",
  usage: '{prefix}fox_girl'+"",
  category: "Anime Reaksi",
  emoji: "sparkle", hidden: false, aliases: []
}
export default function register({ registry }) {
  if (registry.get("fox_girl")) return
  registry.register("fox_girl", async (ctx) => {
    try { return await sendNekosLife(ctx,"fox_girl") }
    catch (e) {
      const err = String(e?.message || e || 'Kesalahan tidak diketahui').slice(0,200)
      return ctx.client.sendText(ctx.msg.chat.id,'❌ ' + err, { replyTo: ctx.msg.id })
    }
  }, { primary: "fox_girl", description: meta.description, category: meta.category, emoji: meta.emoji, usage: meta.usage })
}
