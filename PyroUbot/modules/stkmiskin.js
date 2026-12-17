// Ported from FURINA V17 [stkmiskin]. Compatible with Userbot Celine MTcute.
import { miscellaneous } from './_furina_v2_misc.js'
export const meta = { title: "stkmiskin", description: "Port Telegram stkmiskin dari FURINA V17. Versi teks Telegram.", usage: "{prefix}stkmiskin [argumen]", category: "Furina Lainnya", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  if (registry.get("stkmiskin")) return
  registry.register("stkmiskin", async ctx => {
    try { return await miscellaneous(ctx, "stkmiskin") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"stkmiskin", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
