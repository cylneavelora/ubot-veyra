// Ported from FURINA V17 [duel]. Compatible with Userbot Celine MTcute.
import { economy } from './_furina_v2_economy.js'
export const meta = { title: "duel", description: "Port Telegram duel dari FURINA V17. ", usage: "{prefix}duel [argumen]", category: "Furina Ekonomi", emoji: "shop", aliases: [] }
export default function register({ registry }) {
  if (registry.get("duel")) return
  registry.register("duel", async ctx => {
    try { return await economy(ctx, "duel") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"duel", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
