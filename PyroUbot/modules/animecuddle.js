import { animeReaction } from './_furina_media.js'

export const meta = { title: "Animecuddle", description: "Kirim reaksi anime animecuddle melalui Telegram.", usage: '{prefix}animecuddle'+(" "), category: "Anime Reaction", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  const names = ["animecuddle", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("animecuddle")) return
  registry.register(names, async (ctx) => {
    try { return await animeReaction({...ctx,command:"animecuddle"}, "cuddle"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "animecuddle", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
