import { startQuiz } from './_furina_games.js'

export const meta = { title: "Tebaklirik", description: "Mulai permainan tebaklirik interaktif di Telegram.", usage: '{prefix}tebaklirikfurina'+(" "), category: "Game", emoji: "puzzle", aliases: [] }
export default function register({ registry }) {
  const names = ["tebaklirikfurina", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("tebaklirikfurina")) return
  registry.register(names, async (ctx) => {
    try { return await startQuiz({...ctx,command:"tebaklirikfurina"}, "tebaklirik"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "tebaklirikfurina", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
