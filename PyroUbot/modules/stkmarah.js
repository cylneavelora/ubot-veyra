// Ported from FURINA V17 [stkmarah]. Compatible with Userbot Celine MTcute.
import { miscellaneous } from './_furina_v2_misc.js'
export const meta = { title: "stkmarah", description: "Port Telegram stkmarah dari FURINA V17. Versi teks Telegram.", usage: "{prefix}stkmarah [argumen]", category: "Furina Lainnya", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  if (registry.get("stkmarah")) return
  registry.register("stkmarah", async ctx => {
    try { return await miscellaneous(ctx, "stkmarah") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"stkmarah", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
