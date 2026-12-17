import { basicTool } from './_furina_tools.js'

export const meta = { title: "Totalfeature", description: "Hitung jumlah command aktif dari registry Celine.", usage: '{prefix}totalfeature'+(" "), category: "Tools", emoji: "chart", aliases: [] }
export default function register({ registry }) {
  const names = ["totalfeature", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("totalfeature")) return
  registry.register(names, async (ctx) => {
    try { return await basicTool({...ctx,registry,command:"totalfeature"}, "totalcmd"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "totalfeature", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
