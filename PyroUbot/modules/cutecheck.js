import { funRate } from './_furina_fun.js'

export const meta = { title: "Cutecheck", description: "Skor hiburan acak, bukan penilaian nyata.", usage: '{prefix}cutecheck'+(" [nama]"), category: "Cek Fun", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  const names = ["cutecheck", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("cutecheck")) return
  registry.register(names, async (ctx) => {
    try { return await funRate({...ctx,command:"cutecheck"}, "cutecheck"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "cutecheck", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
