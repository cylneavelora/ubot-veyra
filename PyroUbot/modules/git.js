import { infoApi } from './_furina_online.js'

export const meta = { title: "Git", description: "Cek informasi repositori GitHub publik.", usage: '{prefix}git'+(" <owner/repo>"), category: "Info", emoji: "info", aliases: [] }
export default function register({ registry }) {
  const names = ["git", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("git")) return
  registry.register(names, async (ctx) => {
    try { return await infoApi({...ctx,command:"git"}, "git"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "git", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
