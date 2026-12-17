// Port command dari FURINA V17 ke Telegram MTcute (Meymell).
import { githubArchive } from './_meymell_tools.js'
export const meta = {
  title: "Gitclone",
  description: "Kirim arsip ZIP repo publik GitHub berukuran kecil.",
  usage: '{prefix}gitclone'+" [opsi]",
  category: "Tools",
  emoji: "info", hidden: false, aliases: []
}
export default function register({ registry }) {
  if (registry.get("gitclone")) return
  registry.register("gitclone", async (ctx) => {
    try { return await githubArchive(ctx,"gitclone") }
    catch (e) {
      const err = String(e?.message || e || 'Kesalahan tidak diketahui').slice(0,200)
      return ctx.client.sendText(ctx.msg.chat.id,'❌ ' + err, { replyTo: ctx.msg.id })
    }
  }, { primary: "gitclone", description: meta.description, category: meta.category, emoji: meta.emoji, usage: meta.usage })
}
