// Ported from FURINA V17 [inventory]. Compatible with Userbot Celine MTcute.
import { economy } from './_furina_v2_economy.js'
export const meta = { title: "inventoryfurina", description: "Port Telegram inventory dari FURINA V17. ", usage: "{prefix}inventoryfurina [argumen]", category: "Furina Ekonomi", emoji: "shop", aliases: [] }
export default function register({ registry }) {
  if (registry.get("inventoryfurina")) return
  registry.register("inventoryfurina", async ctx => {
    try { return await economy(ctx, "inventory") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"inventoryfurina", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
