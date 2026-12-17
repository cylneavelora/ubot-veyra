// Port command dari FURINA V17 ke Telegram MTcute (Meymell).
import { sendReaction } from './_meymell_galeri.js'
export const meta = {
  title: "Handhold",
  description: "Kirim reaksi anime handhold melalui API waifu.pics ke Telegram.",
  usage: '{prefix}handhold'+"",
  category: "Anime Reaksi",
  emoji: "sparkle", hidden: false, aliases: []
}
export default function register({ registry }) {
  if (registry.get("handhold")) return
  registry.register("handhold", async (ctx) => {
    try { return await sendReaction(ctx,"handhold") }
    catch (e) {
      const err = String(e?.message || e || 'Kesalahan tidak diketahui').slice(0,200)
      return ctx.client.sendText(ctx.msg.chat.id,'❌ ' + err, { replyTo: ctx.msg.id })
    }
  }, { primary: "handhold", description: meta.description, category: meta.category, emoji: meta.emoji, usage: meta.usage })
}
