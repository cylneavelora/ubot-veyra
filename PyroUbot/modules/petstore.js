import { petAction } from './_furina_pets.js'

export const meta = { title: "Petstore", description: "Fitur peliharaan Telegram: petstore.", usage: '{prefix}petstore'+(" [nama/jenis]"), category: "Pet RPG", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  const names = ["petstore", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("petstore")) return
  registry.register(names, async (ctx) => {
    try { return await petAction({...ctx,command:"petstore"}, "petstore"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "petstore", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
