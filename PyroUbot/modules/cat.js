import { randomPicture } from './_furina_media.js'

export const meta = { title: "Cat", description: "Kirim foto random cat dari dataset FURINA.", usage: '{prefix}cat'+(" "), category: "Foto Acak", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  const names = ["cat", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("cat")) return
  registry.register(names, async (ctx) => {
    try { return await randomPicture({...ctx,command:"cat"}, "cat"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "cat", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
