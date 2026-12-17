// Ported from FURINA V17 [invest]. Compatible with Userbot Celine MTcute.
import { economy } from './_furina_v2_economy.js'
export const meta = { title: "invest", description: "Port Telegram invest dari FURINA V17. ", usage: "{prefix}invest [argumen]", category: "Furina Ekonomi", emoji: "shop", aliases: [] }
export default function register({ registry }) {
  if (registry.get("invest")) return
  registry.register("invest", async ctx => {
    try { return await economy(ctx, "invest") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"invest", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
