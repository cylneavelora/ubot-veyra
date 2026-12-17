import { petAction } from './_furina_pets.js'

export const meta = { title: "Petbattle", description: "Fitur peliharaan Telegram: petbattle.", usage: '{prefix}petbattle'+(" [nama/jenis]"), category: "Pet RPG", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  const names = ["petbattle", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("petbattle")) return
  registry.register(names, async (ctx) => {
    try { return await petAction({...ctx,command:"petbattle"}, "petbattle"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "petbattle", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
