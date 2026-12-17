import { basicTool } from './_furina_tools.js'

export const meta = { title: "Runtime", description: "Tampilkan waktu aktif proses Userbot.", usage: '{prefix}runtime'+(" "), category: "Tools", emoji: "time", aliases: [] }
export default function register({ registry }) {
  const names = ["runtime", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("runtime")) return
  registry.register(names, async (ctx) => {
    try { return await basicTool({...ctx,command:"runtime"}, "runtime"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "runtime", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
