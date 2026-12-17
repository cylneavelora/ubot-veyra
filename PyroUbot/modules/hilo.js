import { arcade } from './_furina_games.js'

export const meta = { title: "Hilo", description: "Permainan hilo versi Telegram tanpa taruhan uang asli.", usage: '{prefix}hilo'+(" [start/hit/stand/angka]"), category: "Game", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  const names = ["hilo", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("hilo")) return
  registry.register(names, async (ctx) => {
    try { return await arcade({...ctx,command:"hilo"}, "hilo"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "hilo", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
