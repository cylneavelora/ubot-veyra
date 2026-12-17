// Ported from FURINA V17 [upgradestats]. Compatible with Userbot Celine MTcute.
import { economy } from './_furina_v2_economy.js'
export const meta = { title: "upgradestats", description: "Port Telegram upgradestats dari FURINA V17. ", usage: "{prefix}upgradestats [argumen]", category: "Furina Ekonomi", emoji: "shop", aliases: [] }
export default function register({ registry }) {
  if (registry.get("upgradestats")) return
  registry.register("upgradestats", async ctx => {
    try { return await economy(ctx, "upgradestats") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"upgradestats", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
