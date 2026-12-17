// Ported from FURINA V17 [stkmisterius]. Compatible with Userbot Celine MTcute.
import { miscellaneous } from './_furina_v2_misc.js'
export const meta = { title: "stkmisterius", description: "Port Telegram stkmisterius dari FURINA V17. Versi teks Telegram.", usage: "{prefix}stkmisterius [argumen]", category: "Furina Lainnya", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  if (registry.get("stkmisterius")) return
  registry.register("stkmisterius", async ctx => {
    try { return await miscellaneous(ctx, "stkmisterius") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"stkmisterius", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
