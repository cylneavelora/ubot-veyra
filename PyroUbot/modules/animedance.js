import { animeReaction } from './_furina_media.js'

export const meta = { title: "Animedance", description: "Kirim reaksi anime animedance melalui Telegram.", usage: '{prefix}animedance'+(" "), category: "Anime Reaction", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  const names = ["animedance", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("animedance")) return
  registry.register(names, async (ctx) => {
    try { return await animeReaction({...ctx,command:"animedance"}, "dance"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "animedance", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
