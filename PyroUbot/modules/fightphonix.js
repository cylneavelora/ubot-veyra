// Ported from FURINA V17 [fightphonix]. Compatible with Userbot Celine MTcute.
import { economy } from './_furina_v2_economy.js'
export const meta = { title: "fightphonix", description: "Port Telegram fightphonix dari FURINA V17. ", usage: "{prefix}fightphonix [argumen]", category: "Furina Ekonomi", emoji: "shop", aliases: [] }
export default function register({ registry }) {
  if (registry.get("fightphonix")) return
  registry.register("fightphonix", async ctx => {
    try { return await economy(ctx, "fightphonix") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"fightphonix", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
