// Port command dari FURINA V17 ke Telegram MTcute (Meymell).
import { handleVote } from './_meymell_voting.js'
export const meta = {
  title: "Checkvote",
  description: "Lihat hasil voting yang aktif.",
  usage: '{prefix}checkvote'+" [opsi]",
  category: "Voting",
  emoji: "chart", hidden: false, aliases: []
}
export default function register({ registry }) {
  if (registry.get("checkvote")) return
  registry.register("checkvote", async (ctx) => {
    try { return await handleVote(ctx,"checkvote") }
    catch (e) {
      const err = String(e?.message || e || 'Kesalahan tidak diketahui').slice(0,200)
      return ctx.client.sendText(ctx.msg.chat.id,'❌ ' + err, { replyTo: ctx.msg.id })
    }
  }, { primary: "checkvote", description: meta.description, category: meta.category, emoji: meta.emoji, usage: meta.usage })
}
