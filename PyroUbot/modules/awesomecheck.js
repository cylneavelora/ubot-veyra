import { funRate } from './_furina_fun.js'

export const meta = { title: "Awesomecheck", description: "Skor hiburan acak, bukan penilaian nyata.", usage: '{prefix}awesomecheck'+(" [nama]"), category: "Cek Fun", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  const names = ["awesomecheck", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("awesomecheck")) return
  registry.register(names, async (ctx) => {
    try { return await funRate({...ctx,command:"awesomecheck"}, "awesomecheck"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "awesomecheck", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
