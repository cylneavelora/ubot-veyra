import { arcade } from './_furina_games.js'

export const meta = { title: "Roulette", description: "Permainan roulette versi Telegram tanpa taruhan uang asli.", usage: '{prefix}roulette'+(" [start/hit/stand/angka]"), category: "Game", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  const names = ["roulette", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("roulette")) return
  registry.register(names, async (ctx) => {
    try { return await arcade({...ctx,command:"roulette"}, "roulette"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "roulette", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
