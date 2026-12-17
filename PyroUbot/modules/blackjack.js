import { arcade } from './_furina_games.js'

export const meta = { title: "Blackjack", description: "Permainan blackjack versi Telegram tanpa taruhan uang asli.", usage: '{prefix}blackjack'+(" [start/hit/stand/angka]"), category: "Game", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  const names = ["blackjack", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("blackjack")) return
  registry.register(names, async (ctx) => {
    try { return await arcade({...ctx,command:"blackjack"}, "blackjack"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "blackjack", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
