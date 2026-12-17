import { animeReaction } from './_furina_media.js'

export const meta = { title: "Animeglomp", description: "Kirim reaksi anime animeglomp melalui Telegram.", usage: '{prefix}animeglomp'+(" "), category: "Anime Reaction", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  const names = ["animeglomp", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("animeglomp")) return
  registry.register(names, async (ctx) => {
    try { return await animeReaction({...ctx,command:"animeglomp"}, "glomp"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "animeglomp", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
