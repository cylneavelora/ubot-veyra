import { randomPicture } from './_furina_media.js'

export const meta = { title: "Car", description: "Kirim foto random car dari dataset FURINA.", usage: '{prefix}car'+(" "), category: "Foto Acak", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  const names = ["car", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("car")) return
  registry.register(names, async (ctx) => {
    try { return await randomPicture({...ctx,command:"car"}, "car"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "car", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
