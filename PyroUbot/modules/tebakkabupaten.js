import { startQuiz } from './_furina_games.js'

export const meta = { title: "Tebakkabupaten", description: "Mulai permainan tebakkabupaten interaktif di Telegram.", usage: '{prefix}tebakkabupaten'+(" "), category: "Game", emoji: "puzzle", aliases: [] }
export default function register({ registry }) {
  const names = ["tebakkabupaten", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("tebakkabupaten")) return
  registry.register(names, async (ctx) => {
    try { return await startQuiz({...ctx,command:"tebakkabupaten"}, "tebakkabupaten"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "tebakkabupaten", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
