import { infoApi } from './_furina_online.js'

export const meta = { title: "Weather", description: "Ramalan cuaca kota dari Open-Meteo.", usage: '{prefix}weather'+(" <kota>"), category: "Info", emoji: "status", aliases: [] }
export default function register({ registry }) {
  const names = ["weather", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("weather")) return
  registry.register(names, async (ctx) => {
    try { return await infoApi({...ctx,command:"weather"}, "weather"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "weather", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
