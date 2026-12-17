import { animeReaction } from './_furina_media.js'

export const meta = { title: "Animehappy", description: "Kirim reaksi anime animehappy melalui Telegram.", usage: '{prefix}animehappy'+(" "), category: "Anime Reaction", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  const names = ["animehappy", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("animehappy")) return
  registry.register(names, async (ctx) => {
    try { return await animeReaction({...ctx,command:"animehappy"}, "happy"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "animehappy", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
