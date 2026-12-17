// Ported from FURINA V17 [heist]. Compatible with Userbot Celine MTcute.
import { economy } from './_furina_v2_economy.js'
export const meta = { title: "heist", description: "Port Telegram heist dari FURINA V17. ", usage: "{prefix}heist [argumen]", category: "Furina Ekonomi", emoji: "shop", aliases: [] }
export default function register({ registry }) {
  if (registry.get("heist")) return
  registry.register("heist", async ctx => {
    try { return await economy(ctx, "heist") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"heist", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
