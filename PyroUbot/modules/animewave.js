import { animeReaction } from './_furina_media.js'

export const meta = { title: "Animewave", description: "Kirim reaksi anime animewave melalui Telegram.", usage: '{prefix}animewave'+(" "), category: "Anime Reaction", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  const names = ["animewave", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("animewave")) return
  registry.register(names, async (ctx) => {
    try { return await animeReaction({...ctx,command:"animewave"}, "wave"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "animewave", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
