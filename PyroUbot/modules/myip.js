import { infoApi } from './_furina_online.js'

export const meta = { title: "Myip", description: "Alamat IP publik server userbot melalui ipify.", usage: '{prefix}myip'+(" "), category: "Info", emoji: "info", aliases: [] }
export default function register({ registry }) {
  const names = ["myip", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("myip")) return
  registry.register(names, async (ctx) => {
    try { return await infoApi({...ctx,command:"myip"}, "myip"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "myip", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
