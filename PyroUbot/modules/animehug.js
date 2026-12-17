import { animeReaction } from './_furina_media.js'

export const meta = { title: "Animehug", description: "Kirim reaksi anime animehug melalui Telegram.", usage: '{prefix}animehug'+(" "), category: "Anime Reaction", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  const names = ["animehug", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("animehug")) return
  registry.register(names, async (ctx) => {
    try { return await animeReaction({...ctx,command:"animehug"}, "hug"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "animehug", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
