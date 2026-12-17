// Ported from FURINA V17 [rankkerja]. Compatible with Userbot Celine MTcute.
import { economy } from './_furina_v2_economy.js'
export const meta = { title: "rankkerja", description: "Port Telegram rankkerja dari FURINA V17. ", usage: "{prefix}rankkerja [argumen]", category: "Furina Ekonomi", emoji: "shop", aliases: [] }
export default function register({ registry }) {
  if (registry.get("rankkerja")) return
  registry.register("rankkerja", async ctx => {
    try { return await economy(ctx, "rankkerja") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"rankkerja", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
