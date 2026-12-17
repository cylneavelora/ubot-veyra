// Ported from FURINA V17 [rumahsakit]. Compatible with Userbot Celine MTcute.
import { economy } from './_furina_v2_economy.js'
export const meta = { title: "rumahsakit", description: "Port Telegram rumahsakit dari FURINA V17. ", usage: "{prefix}rumahsakit [argumen]", category: "Furina Ekonomi", emoji: "shop", aliases: [] }
export default function register({ registry }) {
  if (registry.get("rumahsakit")) return
  registry.register("rumahsakit", async ctx => {
    try { return await economy(ctx, "rumahsakit") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"rumahsakit", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
