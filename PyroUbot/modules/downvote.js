// Port command dari FURINA V17 ke Telegram MTcute (Meymell).
import { handleVote } from './_meymell_voting.js'
export const meta = {
  title: "Downvote",
  description: "Tidak setuju: memilih opsi 2.",
  usage: '{prefix}downvote'+" [opsi]",
  category: "Voting",
  emoji: "chart", hidden: false, aliases: []
}
export default function register({ registry }) {
  if (registry.get("downvote")) return
  registry.register("downvote", async (ctx) => {
    try { return await handleVote(ctx,"downvote") }
    catch (e) {
      const err = String(e?.message || e || 'Kesalahan tidak diketahui').slice(0,200)
      return ctx.client.sendText(ctx.msg.chat.id,'❌ ' + err, { replyTo: ctx.msg.id })
    }
  }, { primary: "downvote", description: meta.description, category: meta.category, emoji: meta.emoji, usage: meta.usage })
}
