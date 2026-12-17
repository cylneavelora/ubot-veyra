import { animeReaction } from './_furina_media.js'

export const meta = { title: "Happy", description: "Kirim reaksi anime happy melalui Telegram.", usage: '{prefix}happy'+(" "), category: "Anime Reaction", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  const names = ["happy", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("happy")) return
  registry.register(names, async (ctx) => {
    try { return await animeReaction({...ctx,command:"happy"}, "happy"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "happy", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
