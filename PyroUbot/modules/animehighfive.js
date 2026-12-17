import { animeReaction } from './_furina_media.js'

export const meta = { title: "Animehighfive", description: "Kirim reaksi anime animehighfive melalui Telegram.", usage: '{prefix}animehighfive'+(" "), category: "Anime Reaction", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  const names = ["animehighfive", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("animehighfive")) return
  registry.register(names, async (ctx) => {
    try { return await animeReaction({...ctx,command:"animehighfive"}, "highfive"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "animehighfive", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
