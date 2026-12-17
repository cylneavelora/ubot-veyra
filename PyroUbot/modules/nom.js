// Port command dari FURINA V17 ke Telegram MTcute (Meymell).
import { sendReaction } from './_meymell_galeri.js'
export const meta = {
  title: "Nom",
  description: "Kirim reaksi anime nom melalui API waifu.pics ke Telegram.",
  usage: '{prefix}nom'+"",
  category: "Anime Reaksi",
  emoji: "sparkle", hidden: false, aliases: []
}
export default function register({ registry }) {
  if (registry.get("nom")) return
  registry.register("nom", async (ctx) => {
    try { return await sendReaction(ctx,"nom") }
    catch (e) {
      const err = String(e?.message || e || 'Kesalahan tidak diketahui').slice(0,200)
      return ctx.client.sendText(ctx.msg.chat.id,'❌ ' + err, { replyTo: ctx.msg.id })
    }
  }, { primary: "nom", description: meta.description, category: meta.category, emoji: meta.emoji, usage: meta.usage })
}
