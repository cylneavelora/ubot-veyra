import { animeReaction } from './_furina_media.js'

export const meta = { title: "Animepoke", description: "Kirim reaksi anime animepoke melalui Telegram.", usage: '{prefix}animepoke'+(" "), category: "Anime Reaction", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  const names = ["animepoke", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("animepoke")) return
  registry.register(names, async (ctx) => {
    try { return await animeReaction({...ctx,command:"animepoke"}, "poke"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "animepoke", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
