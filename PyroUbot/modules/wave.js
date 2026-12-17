import { animeReaction } from './_furina_media.js'

export const meta = { title: "Wave", description: "Kirim reaksi anime wave melalui Telegram.", usage: '{prefix}wave'+(" "), category: "Anime Reaction", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  const names = ["wave", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("wave")) return
  registry.register(names, async (ctx) => {
    try { return await animeReaction({...ctx,command:"wave"}, "wave"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "wave", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
