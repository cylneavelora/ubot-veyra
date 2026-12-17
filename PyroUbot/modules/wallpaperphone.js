import { randomPicture } from './_furina_media.js'

export const meta = { title: "Wallpaperphone", description: "Kirim foto random wallpaperphone dari dataset FURINA.", usage: '{prefix}wallpaperphone'+(" "), category: "Foto Acak", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  const names = ["wallpaperphone", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("wallpaperphone")) return
  registry.register(names, async (ctx) => {
    try { return await randomPicture({...ctx,command:"wallpaperphone"}, "wallpaperphone"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "wallpaperphone", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
