// Ported from FURINA V17 [stklucu]. Compatible with Userbot Celine MTcute.
import { miscellaneous } from './_furina_v2_misc.js'
export const meta = { title: "stklucu", description: "Port Telegram stklucu dari FURINA V17. Versi teks Telegram.", usage: "{prefix}stklucu [argumen]", category: "Furina Lainnya", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  if (registry.get("stklucu")) return
  registry.register("stklucu", async ctx => {
    try { return await miscellaneous(ctx, "stklucu") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"stklucu", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
