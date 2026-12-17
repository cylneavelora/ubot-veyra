import { animeReaction } from './_furina_media.js'

export const meta = { title: "Animeyeet", description: "Kirim reaksi anime animeyeet melalui Telegram.", usage: '{prefix}animeyeet'+(" "), category: "Anime Reaction", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  const names = ["animeyeet", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("animeyeet")) return
  registry.register(names, async (ctx) => {
    try { return await animeReaction({...ctx,command:"animeyeet"}, "yeet"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "animeyeet", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
