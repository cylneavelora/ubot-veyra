import { randomPicture } from './_furina_media.js'

export const meta = { title: "Bike", description: "Kirim foto random bike dari dataset FURINA.", usage: '{prefix}bike'+(" "), category: "Foto Acak", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  const names = ["bike", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("bike")) return
  registry.register(names, async (ctx) => {
    try { return await randomPicture({...ctx,command:"bike"}, "bike"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "bike", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
