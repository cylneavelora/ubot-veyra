// Ported from FURINA V17 [usepotion]. Compatible with Userbot Celine MTcute.
import { romance } from './_furina_v2_waifu.js'
export const meta = { title: "usepotion", description: "Port Telegram usepotion dari FURINA V17. ", usage: "{prefix}usepotion [argumen]", category: "Furina Waifu", emoji: "star", aliases: [] }
export default function register({ registry }) {
  if (registry.get("usepotion")) return
  registry.register("usepotion", async ctx => {
    try { return await romance(ctx, "usepotion") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"usepotion", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
