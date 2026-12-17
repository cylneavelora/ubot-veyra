import { animeReaction } from './_furina_media.js'

export const meta = { title: "Shinobu", description: "Kirim reaksi anime shinobu melalui Telegram.", usage: '{prefix}shinobu'+(" "), category: "Anime Reaction", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  const names = ["shinobu", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("shinobu")) return
  registry.register(names, async (ctx) => {
    try { return await animeReaction({...ctx,command:"shinobu"}, "shinobu"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "shinobu", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
