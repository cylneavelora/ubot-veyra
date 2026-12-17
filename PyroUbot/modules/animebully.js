import { animeReaction } from './_furina_media.js'

export const meta = { title: "Animebully", description: "Kirim reaksi anime animebully melalui Telegram.", usage: '{prefix}animebully'+(" "), category: "Anime Reaction", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  const names = ["animebully", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("animebully")) return
  registry.register(names, async (ctx) => {
    try { return await animeReaction({...ctx,command:"animebully"}, "bully"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "animebully", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
