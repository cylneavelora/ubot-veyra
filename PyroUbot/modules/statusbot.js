import { basicTool } from './_furina_tools.js'

export const meta = { title: "Statusbot", description: "Cek latensi proses dan status runtime Telegram.", usage: '{prefix}statusbot'+(" "), category: "Tools", emoji: "status", aliases: [] }
export default function register({ registry }) {
  const names = ["statusbot", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("statusbot")) return
  registry.register(names, async (ctx) => {
    try { return await basicTool({...ctx,command:"statusbot"}, "statusbot"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "statusbot", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
