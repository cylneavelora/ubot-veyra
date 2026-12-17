// Port command dari FURINA V17 ke Telegram MTcute (Meymell).
import { handleVote } from './_meymell_voting.js'
export const meta = {
  title: "Upvote",
  description: "Setujui voting: memilih opsi 1.",
  usage: '{prefix}upvote'+" [opsi]",
  category: "Voting",
  emoji: "chart", hidden: false, aliases: []
}
export default function register({ registry }) {
  if (registry.get("upvote")) return
  registry.register("upvote", async (ctx) => {
    try { return await handleVote(ctx,"upvote") }
    catch (e) {
      const err = String(e?.message || e || 'Kesalahan tidak diketahui').slice(0,200)
      return ctx.client.sendText(ctx.msg.chat.id,'❌ ' + err, { replyTo: ctx.msg.id })
    }
  }, { primary: "upvote", description: meta.description, category: meta.category, emoji: meta.emoji, usage: meta.usage })
}
