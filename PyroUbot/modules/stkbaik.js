// Ported from FURINA V17 [stkbaik]. Compatible with Userbot Celine MTcute.
import { miscellaneous } from './_furina_v2_misc.js'
export const meta = { title: "stkbaik", description: "Port Telegram stkbaik dari FURINA V17. Versi teks Telegram.", usage: "{prefix}stkbaik [argumen]", category: "Furina Lainnya", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  if (registry.get("stkbaik")) return
  registry.register("stkbaik", async ctx => {
    try { return await miscellaneous(ctx, "stkbaik") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"stkbaik", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
