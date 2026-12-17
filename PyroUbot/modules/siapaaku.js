import { startQuiz } from './_furina_games.js'

export const meta = { title: "Siapaaku", description: "Mulai permainan siapaaku interaktif di Telegram.", usage: '{prefix}siapaaku'+(" "), category: "Game", emoji: "puzzle", aliases: [] }
export default function register({ registry }) {
  const names = ["siapaaku", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("siapaaku")) return
  registry.register(names, async (ctx) => {
    try { return await startQuiz({...ctx,command:"siapaaku"}, "siapaaku"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "siapaaku", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
