// Ported from FURINA V17 [pinjol]. Compatible with Userbot Celine MTcute.
import { economy } from './_furina_v2_economy.js'
export const meta = { title: "pinjol", description: "Port Telegram pinjol dari FURINA V17. ", usage: "{prefix}pinjol [argumen]", category: "Furina Ekonomi", emoji: "shop", aliases: [] }
export default function register({ registry }) {
  if (registry.get("pinjol")) return
  registry.register("pinjol", async ctx => {
    try { return await economy(ctx, "pinjol") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"pinjol", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
