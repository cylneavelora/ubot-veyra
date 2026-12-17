// Ported from FURINA V17 [nyawit]. Compatible with Userbot Celine MTcute.
import { economy } from './_furina_v2_economy.js'
export const meta = { title: "nyawit", description: "Port Telegram nyawit dari FURINA V17. ", usage: "{prefix}nyawit [argumen]", category: "Furina Ekonomi", emoji: "shop", aliases: [] }
export default function register({ registry }) {
  if (registry.get("nyawit")) return
  registry.register("nyawit", async ctx => {
    try { return await economy(ctx, "nyawit") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"nyawit", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
