import { animeReaction } from './_furina_media.js'

export const meta = { title: "Animeslap", description: "Kirim reaksi anime animeslap melalui Telegram.", usage: '{prefix}animeslap'+(" "), category: "Anime Reaction", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  const names = ["animeslap", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("animeslap")) return
  registry.register(names, async (ctx) => {
    try { return await animeReaction({...ctx,command:"animeslap"}, "slap"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "animeslap", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
