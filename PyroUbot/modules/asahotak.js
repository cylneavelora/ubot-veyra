import { startQuiz } from './_furina_games.js'

export const meta = { title: "Asahotak", description: "Mulai permainan asahotak interaktif di Telegram.", usage: '{prefix}asahotak'+(" "), category: "Game", emoji: "puzzle", aliases: [] }
export default function register({ registry }) {
  const names = ["asahotak", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("asahotak")) return
  registry.register(names, async (ctx) => {
    try { return await startQuiz({...ctx,command:"asahotak"}, "asahotak"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "asahotak", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
