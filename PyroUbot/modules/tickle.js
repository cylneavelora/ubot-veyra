import { animeReaction } from './_furina_media.js'

export const meta = { title: "Tickle", description: "Kirim reaksi anime tickle melalui Telegram.", usage: '{prefix}tickle'+(" "), category: "Anime Reaction", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  const names = ["tickle", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("tickle")) return
  registry.register(names, async (ctx) => {
    try { return await animeReaction({...ctx,command:"tickle"}, "tickle"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "tickle", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
