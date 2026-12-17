import { animeReaction } from './_furina_media.js'

export const meta = { title: "Animekill", description: "Kirim reaksi anime animekill melalui Telegram.", usage: '{prefix}animekill'+(" "), category: "Anime Reaction", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  const names = ["animekill", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("animekill")) return
  registry.register(names, async (ctx) => {
    try { return await animeReaction({...ctx,command:"animekill"}, "kill"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "animekill", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
