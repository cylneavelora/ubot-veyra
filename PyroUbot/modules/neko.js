import { randomPicture } from './_furina_media.js'

export const meta = { title: "Neko", description: "Kirim gambar anime random dari dataset FURINA.", usage: '{prefix}neko'+(" "), category: "Anime", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  const names = ["neko", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("neko")) return
  registry.register(names, async (ctx) => {
    try { return await randomPicture({...ctx,command:"neko"}, "neko"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "neko", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
