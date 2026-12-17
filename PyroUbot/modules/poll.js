// Port command dari FURINA V17 ke Telegram MTcute (Meymell).
import { handleVote } from './_meymell_voting.js'
export const meta = {
  title: "Poll",
  description: "Buat voting: .poll Pertanyaan | Jawaban1 | Jawaban2.",
  usage: '{prefix}poll'+" [opsi]",
  category: "Voting",
  emoji: "chart", hidden: false, aliases: []
}
export default function register({ registry }) {
  if (registry.get("poll")) return
  registry.register("poll", async (ctx) => {
    try { return await handleVote(ctx,"poll") }
    catch (e) {
      const err = String(e?.message || e || 'Kesalahan tidak diketahui').slice(0,200)
      return ctx.client.sendText(ctx.msg.chat.id,'❌ ' + err, { replyTo: ctx.msg.id })
    }
  }, { primary: "poll", description: meta.description, category: meta.category, emoji: meta.emoji, usage: meta.usage })
}
