// Ported from FURINA V17 [kriminal]. Compatible with Userbot Celine MTcute.
import { economy } from './_furina_v2_economy.js'
export const meta = { title: "kriminal", description: "Port Telegram kriminal dari FURINA V17. ", usage: "{prefix}kriminal [argumen]", category: "Furina Ekonomi", emoji: "shop", aliases: [] }
export default function register({ registry }) {
  if (registry.get("kriminal")) return
  registry.register("kriminal", async ctx => {
    try { return await economy(ctx, "kriminal") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"kriminal", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
