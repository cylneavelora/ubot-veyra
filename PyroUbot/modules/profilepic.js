import { randomPicture } from './_furina_media.js'

export const meta = { title: "Profilepic", description: "Kirim foto random profilepic dari dataset FURINA.", usage: '{prefix}profilepic'+(" "), category: "Foto Acak", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  const names = ["profilepic", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("profilepic")) return
  registry.register(names, async (ctx) => {
    try { return await randomPicture({...ctx,command:"profilepic"}, "profilepic"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "profilepic", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
