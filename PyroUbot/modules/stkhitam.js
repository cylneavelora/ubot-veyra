// Ported from FURINA V17 [stkhitam]. Compatible with Userbot Celine MTcute.
import { miscellaneous } from './_furina_v2_misc.js'
export const meta = { title: "stkhitam", description: "Port Telegram stkhitam dari FURINA V17. Versi teks Telegram.", usage: "{prefix}stkhitam [argumen]", category: "Furina Lainnya", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  if (registry.get("stkhitam")) return
  registry.register("stkhitam", async ctx => {
    try { return await miscellaneous(ctx, "stkhitam") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"stkhitam", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
