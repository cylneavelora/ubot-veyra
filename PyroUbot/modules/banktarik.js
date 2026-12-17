// Ported from FURINA V17 [banktarik]. Compatible with Userbot Celine MTcute.
import { economy } from './_furina_v2_economy.js'
export const meta = { title: "banktarik", description: "Port Telegram banktarik dari FURINA V17. ", usage: "{prefix}banktarik [argumen]", category: "Furina Ekonomi", emoji: "shop", aliases: [] }
export default function register({ registry }) {
  if (registry.get("banktarik")) return
  registry.register("banktarik", async ctx => {
    try { return await economy(ctx, "banktarik") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"banktarik", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
