import { randomPicture } from './_furina_media.js'

export const meta = { title: "Ryujin", description: "Kirim foto random ryujin dari dataset FURINA.", usage: '{prefix}ryujin'+(" "), category: "Foto Acak", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  const names = ["ryujin", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("ryujin")) return
  registry.register(names, async (ctx) => {
    try { return await randomPicture({...ctx,command:"ryujin"}, "ryujin"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "ryujin", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
