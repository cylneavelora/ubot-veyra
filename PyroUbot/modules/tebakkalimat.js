import { startQuiz } from './_furina_games.js'

export const meta = { title: "Tebakkalimat", description: "Mulai permainan tebakkalimat interaktif di Telegram.", usage: '{prefix}tebakkalimat'+(" "), category: "Game", emoji: "puzzle", aliases: [] }
export default function register({ registry }) {
  const names = ["tebakkalimat", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("tebakkalimat")) return
  registry.register(names, async (ctx) => {
    try { return await startQuiz({...ctx,command:"tebakkalimat"}, "tebakkalimat"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "tebakkalimat", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
