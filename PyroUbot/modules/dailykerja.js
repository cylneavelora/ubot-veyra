// Ported from FURINA V17 [dailykerja]. Compatible with Userbot Celine MTcute.
import { economy } from './_furina_v2_economy.js'
export const meta = { title: "dailykerja", description: "Port Telegram dailykerja dari FURINA V17. ", usage: "{prefix}dailykerja [argumen]", category: "Furina Ekonomi", emoji: "shop", aliases: [] }
export default function register({ registry }) {
  if (registry.get("dailykerja")) return
  registry.register("dailykerja", async ctx => {
    try { return await economy(ctx, "dailykerja") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"dailykerja", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
