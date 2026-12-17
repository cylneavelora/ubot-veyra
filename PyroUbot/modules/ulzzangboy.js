import { randomPicture } from './_furina_media.js'

export const meta = { title: "Ulzzangboy", description: "Kirim foto random ulzzangboy dari dataset FURINA.", usage: '{prefix}ulzzangboy'+(" "), category: "Foto Acak", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  const names = ["ulzzangboy", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("ulzzangboy")) return
  registry.register(names, async (ctx) => {
    try { return await randomPicture({...ctx,command:"ulzzangboy"}, "ulzzangboy"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "ulzzangboy", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
