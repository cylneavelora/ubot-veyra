// Port command dari FURINA V17 ke Telegram MTcute (Meymell).
import { sendReaction } from './_meymell_galeri.js'
export const meta = {
  title: "Smug",
  description: "Kirim reaksi anime smug melalui API waifu.pics ke Telegram.",
  usage: '{prefix}smug'+"",
  category: "Anime Reaksi",
  emoji: "sparkle", hidden: false, aliases: []
}
export default function register({ registry }) {
  if (registry.get("smug")) return
  registry.register("smug", async (ctx) => {
    try { return await sendReaction(ctx,"smug") }
    catch (e) {
      const err = String(e?.message || e || 'Kesalahan tidak diketahui').slice(0,200)
      return ctx.client.sendText(ctx.msg.chat.id,'❌ ' + err, { replyTo: ctx.msg.id })
    }
  }, { primary: "smug", description: meta.description, category: meta.category, emoji: meta.emoji, usage: meta.usage })
}
