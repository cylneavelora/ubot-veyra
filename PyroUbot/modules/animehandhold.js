import { animeReaction } from './_furina_media.js'

export const meta = { title: "Animehandhold", description: "Kirim reaksi anime animehandhold melalui Telegram.", usage: '{prefix}animehandhold'+(" "), category: "Anime Reaction", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  const names = ["animehandhold", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("animehandhold")) return
  registry.register(names, async (ctx) => {
    try { return await animeReaction({...ctx,command:"animehandhold"}, "handhold"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "animehandhold", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
