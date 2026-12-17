import { petAction } from './_furina_pets.js'

export const meta = { title: "Adupet", description: "Fitur peliharaan Telegram: adupet.", usage: '{prefix}adupet'+(" [nama/jenis]"), category: "Pet RPG", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  const names = ["adupet", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("adupet")) return
  registry.register(names, async (ctx) => {
    try { return await petAction({...ctx,command:"adupet"}, "adupet"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "adupet", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
