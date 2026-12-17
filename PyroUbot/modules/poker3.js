import { arcade } from './_furina_games.js'

export const meta = { title: "Poker3", description: "Permainan poker3 versi Telegram tanpa taruhan uang asli.", usage: '{prefix}poker3'+(" [start/hit/stand/angka]"), category: "Game", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  const names = ["poker3", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("poker3")) return
  registry.register(names, async (ctx) => {
    try { return await arcade({...ctx,command:"poker3"}, "poker3"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "poker3", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
