import { animeReaction } from './_furina_media.js'

export const meta = { title: "Cry", description: "Kirim reaksi anime cry melalui Telegram.", usage: '{prefix}cry'+(" "), category: "Anime Reaction", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  const names = ["cry", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("cry")) return
  registry.register(names, async (ctx) => {
    try { return await animeReaction({...ctx,command:"cry"}, "cry"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "cry", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
