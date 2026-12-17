// Ported from FURINA V17 [bansos]. Compatible with Userbot Celine MTcute.
import { economy } from './_furina_v2_economy.js'
export const meta = { title: "bansosfurina", description: "Port Telegram bansos dari FURINA V17. ", usage: "{prefix}bansosfurina [argumen]", category: "Furina Ekonomi", emoji: "shop", aliases: [] }
export default function register({ registry }) {
  if (registry.get("bansosfurina")) return
  registry.register("bansosfurina", async ctx => {
    try { return await economy(ctx, "bansos") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"bansosfurina", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
