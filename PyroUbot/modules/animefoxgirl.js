import { animeReaction } from './_furina_media.js'

export const meta = { title: "Animefoxgirl", description: "Kirim reaksi anime animefoxgirl melalui Telegram.", usage: '{prefix}animefoxgirl'+(" "), category: "Anime Reaction", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  const names = ["animefoxgirl", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("animefoxgirl")) return
  registry.register(names, async (ctx) => {
    try { return await animeReaction({...ctx,command:"animefoxgirl"}, "waifu"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "animefoxgirl", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
