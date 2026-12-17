import { startQuiz } from './_furina_games.js'

export const meta = { title: "Tebaklogo", description: "Mulai permainan tebaklogo interaktif di Telegram.", usage: '{prefix}tebaklogofurina'+(" "), category: "Game", emoji: "puzzle", aliases: [] }
export default function register({ registry }) {
  const names = ["tebaklogofurina", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("tebaklogofurina")) return
  registry.register(names, async (ctx) => {
    try { return await startQuiz({...ctx,command:"tebaklogofurina"}, "tebaklogo"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "tebaklogofurina", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
