// Ported from FURINA V17 [begal]. Compatible with Userbot Celine MTcute.
import { economy } from './_furina_v2_economy.js'
export const meta = { title: "begal", description: "Port Telegram begal dari FURINA V17. ", usage: "{prefix}begal [argumen]", category: "Furina Ekonomi", emoji: "shop", aliases: [] }
export default function register({ registry }) {
  if (registry.get("begal")) return
  registry.register("begal", async ctx => {
    try { return await economy(ctx, "begal") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"begal", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
