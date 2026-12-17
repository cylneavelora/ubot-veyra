import { randomPicture } from './_furina_media.js'

export const meta = { title: "Aesthetic", description: "Kirim foto random aesthetic dari dataset FURINA.", usage: '{prefix}aesthetic'+(" "), category: "Foto Acak", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  const names = ["aesthetic", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("aesthetic")) return
  registry.register(names, async (ctx) => {
    try { return await randomPicture({...ctx,command:"aesthetic"}, "aesthetic"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "aesthetic", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
