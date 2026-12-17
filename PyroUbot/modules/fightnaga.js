// Ported from FURINA V17 [fightnaga]. Compatible with Userbot Celine MTcute.
import { economy } from './_furina_v2_economy.js'
export const meta = { title: "fightnaga", description: "Port Telegram fightnaga dari FURINA V17. ", usage: "{prefix}fightnaga [argumen]", category: "Furina Ekonomi", emoji: "shop", aliases: [] }
export default function register({ registry }) {
  if (registry.get("fightnaga")) return
  registry.register("fightnaga", async ctx => {
    try { return await economy(ctx, "fightnaga") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"fightnaga", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
