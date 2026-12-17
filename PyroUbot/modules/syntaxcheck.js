// Port command dari FURINA V17 ke Telegram MTcute (Meymell).
import { syntaxCheck } from './_meymell_teks.js'
export const meta = {
  title: "Syntaxcheck",
  description: "Cek sintaks JavaScript teks tanpa menjalankannya.",
  usage: '{prefix}syntaxcheck'+" [opsi]",
  category: "Tools",
  emoji: "check", hidden: false, aliases: []
}
export default function register({ registry }) {
  if (registry.get("syntaxcheck")) return
  registry.register("syntaxcheck", async (ctx) => {
    try { return await syntaxCheck(ctx,"syntaxcheck") }
    catch (e) {
      const err = String(e?.message || e || 'Kesalahan tidak diketahui').slice(0,200)
      return ctx.client.sendText(ctx.msg.chat.id,'❌ ' + err, { replyTo: ctx.msg.id })
    }
  }, { primary: "syntaxcheck", description: meta.description, category: meta.category, emoji: meta.emoji, usage: meta.usage })
}
