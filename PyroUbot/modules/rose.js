import { randomPicture } from './_furina_media.js'

export const meta = { title: "Rose", description: "Kirim foto random rose dari dataset FURINA.", usage: '{prefix}rose'+(" "), category: "Foto Acak", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  const names = ["rose", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("rose")) return
  registry.register(names, async (ctx) => {
    try { return await randomPicture({...ctx,command:"rose"}, "rose"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "rose", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
