// Ported from FURINA V17 [banknabung]. Compatible with Userbot Celine MTcute.
import { economy } from './_furina_v2_economy.js'
export const meta = { title: "banknabung", description: "Port Telegram banknabung dari FURINA V17. ", usage: "{prefix}banknabung [argumen]", category: "Furina Ekonomi", emoji: "shop", aliases: [] }
export default function register({ registry }) {
  if (registry.get("banknabung")) return
  registry.register("banknabung", async ctx => {
    try { return await economy(ctx, "banknabung") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"banknabung", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
