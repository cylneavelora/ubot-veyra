import { animeReaction } from './_furina_media.js'

export const meta = { title: "Wink", description: "Kirim reaksi anime wink melalui Telegram.", usage: '{prefix}wink'+(" "), category: "Anime Reaction", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  const names = ["wink", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("wink")) return
  registry.register(names, async (ctx) => {
    try { return await animeReaction({...ctx,command:"wink"}, "wink"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "wink", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
