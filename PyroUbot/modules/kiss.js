import { animeReaction } from './_furina_media.js'

export const meta = { title: "Kiss", description: "Kirim reaksi anime kiss melalui Telegram.", usage: '{prefix}kiss'+(" "), category: "Anime Reaction", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  const names = ["kiss", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("kiss")) return
  registry.register(names, async (ctx) => {
    try { return await animeReaction({...ctx,command:"kiss"}, "kiss"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "kiss", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
