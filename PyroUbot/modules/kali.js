import { calculator } from './_furina_text.js'

export const meta = { title: "Kali", description: "Hitung kali tanpa API eksternal.", usage: '{prefix}kali'+(" <angka/ekspresi>"), category: "Matematika", emoji: "chart", aliases: [] }
export default function register({ registry }) {
  const names = ["kali", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("kali")) return
  registry.register(names, async (ctx) => {
    try { return await calculator({...ctx,command:"kali"}, "kali"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "kali", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
