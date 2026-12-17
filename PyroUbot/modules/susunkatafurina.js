import { startQuiz } from './_furina_games.js'

export const meta = { title: "Susunkata", description: "Mulai permainan susunkata interaktif di Telegram.", usage: '{prefix}susunkatafurina'+(" "), category: "Game", emoji: "puzzle", aliases: [] }
export default function register({ registry }) {
  const names = ["susunkatafurina", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("susunkatafurina")) return
  registry.register(names, async (ctx) => {
    try { return await startQuiz({...ctx,command:"susunkatafurina"}, "susunkata"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "susunkatafurina", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
