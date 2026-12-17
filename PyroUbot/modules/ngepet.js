// Ported from FURINA V17 [ngepet]. Compatible with Userbot Celine MTcute.
import { economy } from './_furina_v2_economy.js'
export const meta = { title: "ngepet", description: "Port Telegram ngepet dari FURINA V17. ", usage: "{prefix}ngepet [argumen]", category: "Furina Ekonomi", emoji: "shop", aliases: [] }
export default function register({ registry }) {
  if (registry.get("ngepet")) return
  registry.register("ngepet", async ctx => {
    try { return await economy(ctx, "ngepet") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"ngepet", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
