import { calculator } from './_furina_text.js'

export const meta = { title: "Kurang", description: "Hitung kurang tanpa API eksternal.", usage: '{prefix}kurang'+(" <angka/ekspresi>"), category: "Matematika", emoji: "chart", aliases: [] }
export default function register({ registry }) {
  const names = ["kurang", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("kurang")) return
  registry.register(names, async (ctx) => {
    try { return await calculator({...ctx,command:"kurang"}, "kurang"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "kurang", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
