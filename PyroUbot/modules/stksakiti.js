// Ported from FURINA V17 [stksakiti]. Compatible with Userbot Celine MTcute.
import { miscellaneous } from './_furina_v2_misc.js'
export const meta = { title: "stksakiti", description: "Port Telegram stksakiti dari FURINA V17. Versi teks Telegram.", usage: "{prefix}stksakiti [argumen]", category: "Furina Lainnya", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  if (registry.get("stksakiti")) return
  registry.register("stksakiti", async ctx => {
    try { return await miscellaneous(ctx, "stksakiti") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"stksakiti", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
