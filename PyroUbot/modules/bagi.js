import { calculator } from './_furina_text.js'

export const meta = { title: "Bagi", description: "Hitung bagi tanpa API eksternal.", usage: '{prefix}bagi'+(" <angka/ekspresi>"), category: "Matematika", emoji: "chart", aliases: [] }
export default function register({ registry }) {
  const names = ["bagi", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("bagi")) return
  registry.register(names, async (ctx) => {
    try { return await calculator({...ctx,command:"bagi"}, "bagi"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "bagi", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
