import { animeReaction } from './_furina_media.js'

export const meta = { title: "Animetickle", description: "Kirim reaksi anime animetickle melalui Telegram.", usage: '{prefix}animetickle'+(" "), category: "Anime Reaction", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  const names = ["animetickle", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("animetickle")) return
  registry.register(names, async (ctx) => {
    try { return await animeReaction({...ctx,command:"animetickle"}, "tickle"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "animetickle", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
