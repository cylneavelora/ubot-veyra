import { petAction } from './_furina_pets.js'

export const meta = { title: "Equippet", description: "Fitur peliharaan Telegram: equippet.", usage: '{prefix}equippet'+(" [nama/jenis]"), category: "Pet RPG", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  const names = ["equippet", ...meta.aliases].filter(n => !registry.get(n))
  if (!names.length || registry.get("equippet")) return
  registry.register(names, async (ctx) => {
    try { return await petAction({...ctx,command:"equippet"}, "equippet"); }
    catch (error) {
      const reason = String(error?.message || error || 'Gagal').slice(0,150)
      return ctx.client.sendText(ctx.msg.chat.id, `❌ ${reason}`, { replyTo: ctx.msg.id })
    }
  }, { primary: "equippet", description: meta.description, usage: meta.usage, category: meta.category, emoji: meta.emoji })
}
