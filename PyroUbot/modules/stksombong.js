// Ported from FURINA V17 [stksombong]. Compatible with Userbot Celine MTcute.
import { miscellaneous } from './_furina_v2_misc.js'
export const meta = { title: "stksombong", description: "Port Telegram stksombong dari FURINA V17. Versi teks Telegram.", usage: "{prefix}stksombong [argumen]", category: "Furina Lainnya", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  if (registry.get("stksombong")) return
  registry.register("stksombong", async ctx => {
    try { return await miscellaneous(ctx, "stksombong") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"stksombong", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
