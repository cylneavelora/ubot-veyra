// Ported from FURINA V17 [stksabar]. Compatible with Userbot Celine MTcute.
import { miscellaneous } from './_furina_v2_misc.js'
export const meta = { title: "stksabar", description: "Port Telegram stksabar dari FURINA V17. Versi teks Telegram.", usage: "{prefix}stksabar [argumen]", category: "Furina Lainnya", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  if (registry.get("stksabar")) return
  registry.register("stksabar", async ctx => {
    try { return await miscellaneous(ctx, "stksabar") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"stksabar", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
