// Ported from FURINA V17 [richest]. Compatible with Userbot Celine MTcute.
import { economy } from './_furina_v2_economy.js'
export const meta = { title: "richest", description: "Port Telegram richest dari FURINA V17. ", usage: "{prefix}richest [argumen]", category: "Furina Ekonomi", emoji: "shop", aliases: [] }
export default function register({ registry }) {
  if (registry.get("richest")) return
  registry.register("richest", async ctx => {
    try { return await economy(ctx, "richest") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"richest", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
