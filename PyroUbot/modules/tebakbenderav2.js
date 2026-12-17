import { startQuiz } from './_furina_games.js'

export const meta = { title: "Tebakbenderav2", description: "Mulai permainan tebakbenderav2 interaktif di Telegram.", usage: '{prefix}tebakbenderav2'+(" "), category: "Game", emoji: "puzzle", aliases: [] }
export default function register({ registry }) {
  const names = ["tebakbenderav2", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("tebakbenderav2")) return
  registry.register(names, async (ctx) => {
    try { return await startQuiz({...ctx,command:"tebakbenderav2"}, "tebakbenderav2"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "tebakbenderav2", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
