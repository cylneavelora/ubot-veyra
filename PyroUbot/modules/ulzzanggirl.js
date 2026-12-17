import { randomPicture } from './_furina_media.js'

export const meta = { title: "Ulzzanggirl", description: "Kirim foto random ulzzanggirl dari dataset FURINA.", usage: '{prefix}ulzzanggirl'+(" "), category: "Foto Acak", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  const names = ["ulzzanggirl", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("ulzzanggirl")) return
  registry.register(names, async (ctx) => {
    try { return await randomPicture({...ctx,command:"ulzzanggirl"}, "ulzzanggirl"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "ulzzanggirl", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
