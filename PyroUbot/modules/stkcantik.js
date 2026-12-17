// Ported from FURINA V17 [stkcantik]. Compatible with Userbot Celine MTcute.
import { miscellaneous } from './_furina_v2_misc.js'
export const meta = { title: "stkcantik", description: "Port Telegram stkcantik dari FURINA V17. Versi teks Telegram.", usage: "{prefix}stkcantik [argumen]", category: "Furina Lainnya", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  if (registry.get("stkcantik")) return
  registry.register("stkcantik", async ctx => {
    try { return await miscellaneous(ctx, "stkcantik") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"stkcantik", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
