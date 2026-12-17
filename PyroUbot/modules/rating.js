// Ported from FURINA V17 [rating]. Compatible with Userbot Celine MTcute.
import { miscellaneous } from './_furina_v2_misc.js'
export const meta = { title: "rating", description: "Port Telegram rating dari FURINA V17. ", usage: "{prefix}rating [argumen]", category: "Furina Lainnya", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  if (registry.get("rating")) return
  registry.register("rating", async ctx => {
    try { return await miscellaneous(ctx, "rating") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"rating", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
