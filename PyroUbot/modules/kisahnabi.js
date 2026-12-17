// Ported from FURINA V17 [kisahnabi]. Compatible with Userbot Celine MTcute.
import { miscellaneous } from './_furina_v2_misc.js'
export const meta = { title: "kisahnabi", description: "Port Telegram kisahnabi dari FURINA V17. ", usage: "{prefix}kisahnabi [argumen]", category: "Furina Lainnya", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  if (registry.get("kisahnabi")) return
  registry.register("kisahnabi", async ctx => {
    try { return await miscellaneous(ctx, "kisahnabi") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"kisahnabi", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
