import { animeReaction } from './_furina_media.js'

export const meta = { title: "Animepat", description: "Kirim reaksi anime animepat melalui Telegram.", usage: '{prefix}animepat'+(" "), category: "Anime Reaction", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  const names = ["animepat", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("animepat")) return
  registry.register(names, async (ctx) => {
    try { return await animeReaction({...ctx,command:"animepat"}, "pat"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "animepat", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
