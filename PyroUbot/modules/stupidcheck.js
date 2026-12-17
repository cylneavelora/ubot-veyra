import { funRate } from './_furina_fun.js'

export const meta = { title: "Stupidcheck", description: "Skor hiburan acak, bukan penilaian nyata.", usage: '{prefix}stupidcheck'+(" [nama]"), category: "Cek Fun", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  const names = ["stupidcheck", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("stupidcheck")) return
  registry.register(names, async (ctx) => {
    try { return await funRate({...ctx,command:"stupidcheck"}, "stupidcheck"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "stupidcheck", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
