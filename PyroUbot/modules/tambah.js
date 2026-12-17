import { calculator } from './_furina_text.js'

export const meta = { title: "Tambah", description: "Hitung tambah tanpa API eksternal.", usage: '{prefix}tambah'+(" <angka/ekspresi>"), category: "Matematika", emoji: "chart", aliases: [] }
export default function register({ registry }) {
  const names = ["tambah", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("tambah")) return
  registry.register(names, async (ctx) => {
    try { return await calculator({...ctx,command:"tambah"}, "tambah"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "tambah", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
