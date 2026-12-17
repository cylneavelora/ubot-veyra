import { animeReaction } from './_furina_media.js'

export const meta = { title: "Animemegumin", description: "Kirim reaksi anime animemegumin melalui Telegram.", usage: '{prefix}animemegumin'+(" "), category: "Anime Reaction", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  const names = ["animemegumin", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("animemegumin")) return
  registry.register(names, async (ctx) => {
    try { return await animeReaction({...ctx,command:"animemegumin"}, "megumin"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "animemegumin", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
