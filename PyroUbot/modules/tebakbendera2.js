import { startQuiz } from './_furina_games.js'

export const meta = { title: "Tebakbendera2", description: "Mulai permainan tebakbendera2 interaktif di Telegram.", usage: '{prefix}tebakbendera2'+(" "), category: "Game", emoji: "puzzle", aliases: [] }
export default function register({ registry }) {
  const names = ["tebakbendera2", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("tebakbendera2")) return
  registry.register(names, async (ctx) => {
    try { return await startQuiz({...ctx,command:"tebakbendera2"}, "tebakbendera2"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "tebakbendera2", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
