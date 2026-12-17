// Port command dari FURINA V17 ke Telegram MTcute (Meymell).
import { handleVote } from './_meymell_voting.js'
export const meta = {
  title: "Vote",
  description: "Pilih opsi pada voting aktif: .vote 1.",
  usage: '{prefix}vote'+" [opsi]",
  category: "Voting",
  emoji: "chart", hidden: false, aliases: []
}
export default function register({ registry }) {
  if (registry.get("vote")) return
  registry.register("vote", async (ctx) => {
    try { return await handleVote(ctx,"vote") }
    catch (e) {
      const err = String(e?.message || e || 'Kesalahan tidak diketahui').slice(0,200)
      return ctx.client.sendText(ctx.msg.chat.id,'❌ ' + err, { replyTo: ctx.msg.id })
    }
  }, { primary: "vote", description: meta.description, category: meta.category, emoji: meta.emoji, usage: meta.usage })
}
