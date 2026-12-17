import { animeReaction } from './_furina_media.js'

export const meta = { title: "Animebonk", description: "Kirim reaksi anime animebonk melalui Telegram.", usage: '{prefix}animebonk'+(" "), category: "Anime Reaction", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  const names = ["animebonk", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("animebonk")) return
  registry.register(names, async (ctx) => {
    try { return await animeReaction({...ctx,command:"animebonk"}, "bonk"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "animebonk", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
