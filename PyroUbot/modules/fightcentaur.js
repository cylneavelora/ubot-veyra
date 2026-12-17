// Ported from FURINA V17 [fightcentaur]. Compatible with Userbot Celine MTcute.
import { economy } from './_furina_v2_economy.js'
export const meta = { title: "fightcentaur", description: "Port Telegram fightcentaur dari FURINA V17. ", usage: "{prefix}fightcentaur [argumen]", category: "Furina Ekonomi", emoji: "shop", aliases: [] }
export default function register({ registry }) {
  if (registry.get("fightcentaur")) return
  registry.register("fightcentaur", async ctx => {
    try { return await economy(ctx, "fightcentaur") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"fightcentaur", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
