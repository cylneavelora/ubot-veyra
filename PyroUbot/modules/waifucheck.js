import { funRate } from './_furina_fun.js'

export const meta = { title: "Waifucheck", description: "Skor hiburan acak, bukan penilaian nyata.", usage: '{prefix}waifucheck'+(" [nama]"), category: "Cek Fun", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  const names = ["waifucheck", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("waifucheck")) return
  registry.register(names, async (ctx) => {
    try { return await funRate({...ctx,command:"waifucheck"}, "waifucheck"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "waifucheck", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
