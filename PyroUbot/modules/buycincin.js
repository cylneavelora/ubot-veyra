// Ported from FURINA V17 [buycincin]. Compatible with Userbot Celine MTcute.
import { romance } from './_furina_v2_waifu.js'
export const meta = { title: "buycincin", description: "Port Telegram buycincin dari FURINA V17. ", usage: "{prefix}buycincin [argumen]", category: "Furina Waifu", emoji: "star", aliases: [] }
export default function register({ registry }) {
  if (registry.get("buycincin")) return
  registry.register("buycincin", async ctx => {
    try { return await romance(ctx, "buycincin") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"buycincin", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
