import { randomPicture } from './_furina_media.js'

export const meta = { title: "Wallml", description: "Kirim foto random wallml dari dataset FURINA.", usage: '{prefix}wallml'+(" "), category: "Foto Acak", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  const names = ["wallml", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("wallml")) return
  registry.register(names, async (ctx) => {
    try { return await randomPicture({...ctx,command:"wallml"}, "wallml"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "wallml", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
