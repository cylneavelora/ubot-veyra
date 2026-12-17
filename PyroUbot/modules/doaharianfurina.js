import { doaHarian } from './_furina_islam.js'

export const meta = { title: "Doaharian", description: "Baca kumpulan doa dari dataset FURINA.", usage: '{prefix}doaharianfurina'+(" [pencarian]"), category: "Islami", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  const names = ["doaharianfurina", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("doaharianfurina")) return
  registry.register(names, async (ctx) => {
    try { return await doaHarian({...ctx,command:"doaharianfurina"}, "doaharian"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "doaharianfurina", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
