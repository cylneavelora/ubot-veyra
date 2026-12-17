import { calculator } from './_furina_text.js'

export const meta = { title: "Math", description: "Hitung math tanpa API eksternal.", usage: '{prefix}math'+(" <angka/ekspresi>"), category: "Matematika", emoji: "chart", aliases: [] }
export default function register({ registry }) {
  const names = ["math", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("math")) return
  registry.register(names, async (ctx) => {
    try { return await calculator({...ctx,command:"math"}, "math"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "math", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
