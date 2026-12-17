// Ported from FURINA V17 [advcouple]. Compatible with Userbot Celine MTcute.
import { romance } from './_furina_v2_waifu.js'
export const meta = { title: "advcouple", description: "Port Telegram advcouple dari FURINA V17. ", usage: "{prefix}advcouple [argumen]", category: "Furina Waifu", emoji: "star", aliases: [] }
export default function register({ registry }) {
  if (registry.get("advcouple")) return
  registry.register("advcouple", async ctx => {
    try { return await romance(ctx, "advcouple") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"advcouple", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
