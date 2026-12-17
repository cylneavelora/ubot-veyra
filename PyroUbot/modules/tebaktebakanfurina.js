import { startQuiz } from './_furina_games.js'

export const meta = { title: "Tebaktebakan", description: "Mulai permainan tebaktebakan interaktif di Telegram.", usage: '{prefix}tebaktebakanfurina'+(" "), category: "Game", emoji: "puzzle", aliases: [] }
export default function register({ registry }) {
  const names = ["tebaktebakanfurina", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("tebaktebakanfurina")) return
  registry.register(names, async (ctx) => {
    try { return await startQuiz({...ctx,command:"tebaktebakanfurina"}, "tebaktebakan"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "tebaktebakanfurina", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
