// Port command dari FURINA V17 ke Telegram MTcute (Meymell).
import { handleVote } from './_meymell_voting.js'
export const meta = {
  title: "Deletevote",
  description: "Hapus voting aktif milik pembuatnya.",
  usage: '{prefix}deletevote'+" [opsi]",
  category: "Voting",
  emoji: "chart", hidden: false, aliases: []
}
export default function register({ registry }) {
  if (registry.get("deletevote")) return
  registry.register("deletevote", async (ctx) => {
    try { return await handleVote(ctx,"deletevote") }
    catch (e) {
      const err = String(e?.message || e || 'Kesalahan tidak diketahui').slice(0,200)
      return ctx.client.sendText(ctx.msg.chat.id,'❌ ' + err, { replyTo: ctx.msg.id })
    }
  }, { primary: "deletevote", description: meta.description, category: meta.category, emoji: meta.emoji, usage: meta.usage })
}
