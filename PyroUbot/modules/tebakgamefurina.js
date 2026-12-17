import { startQuiz } from './_furina_games.js'

export const meta = { title: "Tebakgame", description: "Mulai permainan tebakgame interaktif di Telegram.", usage: '{prefix}tebakgamefurina'+(" "), category: "Game", emoji: "puzzle", aliases: [] }
export default function register({ registry }) {
  const names = ["tebakgamefurina", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("tebakgamefurina")) return
  registry.register(names, async (ctx) => {
    try { return await startQuiz({...ctx,command:"tebakgamefurina"}, "tebakgame"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "tebakgamefurina", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
