import { startQuiz } from './_furina_games.js'

export const meta = { title: "Mathquiz", description: "Mulai permainan mathquiz interaktif di Telegram.", usage: '{prefix}mathquiz'+(" "), category: "Game", emoji: "puzzle", aliases: [] }
export default function register({ registry }) {
  const names = ["mathquiz", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("mathquiz")) return
  registry.register(names, async (ctx) => {
    try { return await startQuiz({...ctx,command:"mathquiz"}, "mathquiz"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "mathquiz", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
