import { petAction } from './_furina_pets.js'

export const meta = { title: "Petshop", description: "Fitur peliharaan Telegram: petshop.", usage: '{prefix}petshop'+(" [nama/jenis]"), category: "Pet RPG", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  const names = ["petshop", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("petshop")) return
  registry.register(names, async (ctx) => {
    try { return await petAction({...ctx,command:"petshop"}, "petshop"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "petshop", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
