import { basicTool } from './_furina_tools.js'

export const meta = { title: "Totalcommand", description: "Hitung jumlah command aktif dari registry Celine.", usage: '{prefix}totalcommand'+(" "), category: "Tools", emoji: "chart", aliases: [] }
export default function register({ registry }) {
  const names = ["totalcommand", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("totalcommand")) return
  registry.register(names, async (ctx) => {
    try { return await basicTool({...ctx,registry,command:"totalcommand"}, "totalcmd"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "totalcommand", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
