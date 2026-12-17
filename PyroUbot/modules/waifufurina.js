import { randomPicture } from './_furina_media.js'

export const meta = { title: "Waifu", description: "Kirim gambar anime random dari dataset FURINA.", usage: '{prefix}waifufurina'+(" "), category: "Anime", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  const names = ["waifufurina", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("waifufurina")) return
  registry.register(names, async (ctx) => {
    try { return await randomPicture({...ctx,command:"waifufurina"}, "waifu"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "waifufurina", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
