import { randomPicture } from './_furina_media.js'

export const meta = { title: "Boneka", description: "Kirim foto random boneka dari dataset FURINA.", usage: '{prefix}boneka'+(" "), category: "Foto Acak", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  const names = ["boneka", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("boneka")) return
  registry.register(names, async (ctx) => {
    try { return await randomPicture({...ctx,command:"boneka"}, "boneka"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "boneka", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
