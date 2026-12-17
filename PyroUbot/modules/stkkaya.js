// Ported from FURINA V17 [stkkaya]. Compatible with Userbot Celine MTcute.
import { miscellaneous } from './_furina_v2_misc.js'
export const meta = { title: "stkkaya", description: "Port Telegram stkkaya dari FURINA V17. Versi teks Telegram.", usage: "{prefix}stkkaya [argumen]", category: "Furina Lainnya", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  if (registry.get("stkkaya")) return
  registry.register("stkkaya", async ctx => {
    try { return await miscellaneous(ctx, "stkkaya") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"stkkaya", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
