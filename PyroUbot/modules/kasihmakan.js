import { petAction } from './_furina_pets.js'

export const meta = { title: "Kasihmakan", description: "Fitur peliharaan Telegram: kasihmakan.", usage: '{prefix}kasihmakan'+(" [nama/jenis]"), category: "Pet RPG", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  const names = ["kasihmakan", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("kasihmakan")) return
  registry.register(names, async (ctx) => {
    try { return await petAction({...ctx,command:"kasihmakan"}, "kasihmakan"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "kasihmakan", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
