import { startQuiz } from './_furina_games.js'

export const meta = { title: "Tebakbendera", description: "Mulai permainan tebakbendera interaktif di Telegram.", usage: '{prefix}tebakbendera'+(" "), category: "Game", emoji: "puzzle", aliases: [] }
export default function register({ registry }) {
  const names = ["tebakbendera", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("tebakbendera")) return
  registry.register(names, async (ctx) => {
    try { return await startQuiz({...ctx,command:"tebakbendera"}, "tebakbendera"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "tebakbendera", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
