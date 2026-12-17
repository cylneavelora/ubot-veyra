import { infoApi } from './_furina_online.js'

export const meta = { title: "Npmstalk", description: "Info package npm dari registry resmi.", usage: '{prefix}npmstalk'+(" <paket>"), category: "Info", emoji: "info", aliases: [] }
export default function register({ registry }) {
  const names = ["npmstalk", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("npmstalk")) return
  registry.register(names, async (ctx) => {
    try { return await infoApi({...ctx,command:"npmstalk"}, "npmstalk"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "npmstalk", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
