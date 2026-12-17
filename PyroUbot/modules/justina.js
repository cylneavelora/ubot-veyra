import { randomPicture } from './_furina_media.js'

export const meta = { title: "Justina", description: "Kirim foto random justina dari dataset FURINA.", usage: '{prefix}justina'+(" "), category: "Foto Acak", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  const names = ["justina", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("justina")) return
  registry.register(names, async (ctx) => {
    try { return await randomPicture({...ctx,command:"justina"}, "justina"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "justina", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
