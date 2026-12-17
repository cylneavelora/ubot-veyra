// Ported from FURINA V17 [suapsipir]. Compatible with Userbot Celine MTcute.
import { economy } from './_furina_v2_economy.js'
export const meta = { title: "suapsipir", description: "Port Telegram suapsipir dari FURINA V17. ", usage: "{prefix}suapsipir [argumen]", category: "Furina Ekonomi", emoji: "shop", aliases: [] }
export default function register({ registry }) {
  if (registry.get("suapsipir")) return
  registry.register("suapsipir", async ctx => {
    try { return await economy(ctx, "suapsipir") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"suapsipir", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
