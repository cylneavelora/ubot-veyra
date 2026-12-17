// Ported from FURINA V17 [makan]. Compatible with Userbot Celine MTcute.
import { economy } from './_furina_v2_economy.js'
export const meta = { title: "makan", description: "Port Telegram makan dari FURINA V17. ", usage: "{prefix}makan [argumen]", category: "Furina Ekonomi", emoji: "shop", aliases: [] }
export default function register({ registry }) {
  if (registry.get("makan")) return
  registry.register("makan", async ctx => {
    try { return await economy(ctx, "makan") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"makan", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
