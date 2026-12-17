import { startQuiz } from './_furina_games.js'

export const meta = { title: "Holotts", description: "Mulai permainan holotts interaktif di Telegram.", usage: '{prefix}holotts'+(" "), category: "Game", emoji: "puzzle", aliases: [] }
export default function register({ registry }) {
  const names = ["holotts", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("holotts")) return
  registry.register(names, async (ctx) => {
    try { return await startQuiz({...ctx,command:"holotts"}, "holotts"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "holotts", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
