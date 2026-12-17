import { startQuiz } from './_furina_games.js'

export const meta = { title: "Tebakkimia", description: "Mulai permainan tebakkimia interaktif di Telegram.", usage: '{prefix}tebakkimiafurina'+(" "), category: "Game", emoji: "puzzle", aliases: [] }
export default function register({ registry }) {
  const names = ["tebakkimiafurina", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("tebakkimiafurina")) return
  registry.register(names, async (ctx) => {
    try { return await startQuiz({...ctx,command:"tebakkimiafurina"}, "tebakkimia"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "tebakkimiafurina", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
