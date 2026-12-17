import { animeReaction } from './_furina_media.js'

export const meta = { title: "Animecringe", description: "Kirim reaksi anime animecringe melalui Telegram.", usage: '{prefix}animecringe'+(" "), category: "Anime Reaction", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  const names = ["animecringe", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("animecringe")) return
  registry.register(names, async (ctx) => {
    try { return await animeReaction({...ctx,command:"animecringe"}, "cringe"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "animecringe", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
