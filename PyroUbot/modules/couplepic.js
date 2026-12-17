import { randomPicture } from './_furina_media.js'

export const meta = { title: "Couplepic", description: "Kirim foto random couplepic dari dataset FURINA.", usage: '{prefix}couplepic'+(" "), category: "Foto Acak", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  const names = ["couplepic", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("couplepic")) return
  registry.register(names, async (ctx) => {
    try { return await randomPicture({...ctx,command:"couplepic"}, "couplepic"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "couplepic", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
