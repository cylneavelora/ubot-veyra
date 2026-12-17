// Ported from FURINA V17 [petualang]. Compatible with Userbot Celine MTcute.
import { economy } from './_furina_v2_economy.js'
export const meta = { title: "petualang", description: "Port Telegram petualang dari FURINA V17. ", usage: "{prefix}petualang [argumen]", category: "Furina Ekonomi", emoji: "shop", aliases: [] }
export default function register({ registry }) {
  if (registry.get("petualang")) return
  registry.register("petualang", async ctx => {
    try { return await economy(ctx, "petualang") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"petualang", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
