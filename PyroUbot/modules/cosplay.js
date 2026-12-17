import { randomPicture } from './_furina_media.js'

export const meta = { title: "Cosplay", description: "Kirim foto random cosplay dari dataset FURINA.", usage: '{prefix}cosplay'+(" "), category: "Foto Acak", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  const names = ["cosplay", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("cosplay")) return
  registry.register(names, async (ctx) => {
    try { return await randomPicture({...ctx,command:"cosplay"}, "cosplay"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "cosplay", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
