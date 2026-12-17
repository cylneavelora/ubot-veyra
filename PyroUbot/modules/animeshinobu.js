import { animeReaction } from './_furina_media.js'

export const meta = { title: "Animeshinobu", description: "Kirim reaksi anime animeshinobu melalui Telegram.", usage: '{prefix}animeshinobu'+(" "), category: "Anime Reaction", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  const names = ["animeshinobu", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("animeshinobu")) return
  registry.register(names, async (ctx) => {
    try { return await animeReaction({...ctx,command:"animeshinobu"}, "shinobu"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "animeshinobu", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
