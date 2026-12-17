// Ported from FURINA V17 [nabung]. Compatible with Userbot Celine MTcute.
import { economy } from './_furina_v2_economy.js'
export const meta = { title: "nabung", description: "Port Telegram nabung dari FURINA V17. ", usage: "{prefix}nabung [argumen]", category: "Furina Ekonomi", emoji: "shop", aliases: [] }
export default function register({ registry }) {
  if (registry.get("nabung")) return
  registry.register("nabung", async ctx => {
    try { return await economy(ctx, "nabung") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"nabung", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
