// Ported from FURINA V17 [bankcek]. Compatible with Userbot Celine MTcute.
import { economy } from './_furina_v2_economy.js'
export const meta = { title: "bankcek", description: "Port Telegram bankcek dari FURINA V17. ", usage: "{prefix}bankcek [argumen]", category: "Furina Ekonomi", emoji: "shop", aliases: [] }
export default function register({ registry }) {
  if (registry.get("bankcek")) return
  registry.register("bankcek", async ctx => {
    try { return await economy(ctx, "bankcek") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"bankcek", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
