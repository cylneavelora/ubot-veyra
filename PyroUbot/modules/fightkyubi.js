// Ported from FURINA V17 [fightkyubi]. Compatible with Userbot Celine MTcute.
import { economy } from './_furina_v2_economy.js'
export const meta = { title: "fightkyubi", description: "Port Telegram fightkyubi dari FURINA V17. ", usage: "{prefix}fightkyubi [argumen]", category: "Furina Ekonomi", emoji: "shop", aliases: [] }
export default function register({ registry }) {
  if (registry.get("fightkyubi")) return
  registry.register("fightkyubi", async ctx => {
    try { return await economy(ctx, "fightkyubi") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"fightkyubi", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
