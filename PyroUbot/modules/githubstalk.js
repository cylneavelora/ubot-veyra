// Port command dari FURINA V17 ke Telegram MTcute (Meymell).
import { githubProfile } from './_meymell_tools.js'
export const meta = {
  title: "Githubstalk",
  description: "Lihat profil publik GitHub dari username.",
  usage: '{prefix}githubstalk'+" [opsi]",
  category: "Tools",
  emoji: "info", hidden: false, aliases: []
}
export default function register({ registry }) {
  if (registry.get("githubstalk")) return
  registry.register("githubstalk", async (ctx) => {
    try { return await githubProfile(ctx,"githubstalk") }
    catch (e) {
      const err = String(e?.message || e || 'Kesalahan tidak diketahui').slice(0,200)
      return ctx.client.sendText(ctx.msg.chat.id,'❌ ' + err, { replyTo: ctx.msg.id })
    }
  }, { primary: "githubstalk", description: meta.description, category: meta.category, emoji: meta.emoji, usage: meta.usage })
}
