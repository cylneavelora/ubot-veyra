// Ported from FURINA V17 [heal]. Compatible with Userbot Celine MTcute.
import { economy } from './_furina_v2_economy.js'
export const meta = { title: "healfurina", description: "Port Telegram heal dari FURINA V17. ", usage: "{prefix}healfurina [argumen]", category: "Furina Ekonomi", emoji: "shop", aliases: [] }
export default function register({ registry }) {
  if (registry.get("healfurina")) return
  registry.register("healfurina", async ctx => {
    try { return await economy(ctx, "heal") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"healfurina", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
