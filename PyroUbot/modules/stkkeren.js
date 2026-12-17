// Ported from FURINA V17 [stkkeren]. Compatible with Userbot Celine MTcute.
import { miscellaneous } from './_furina_v2_misc.js'
export const meta = { title: "stkkeren", description: "Port Telegram stkkeren dari FURINA V17. Versi teks Telegram.", usage: "{prefix}stkkeren [argumen]", category: "Furina Lainnya", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  if (registry.get("stkkeren")) return
  registry.register("stkkeren", async ctx => {
    try { return await miscellaneous(ctx, "stkkeren") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"stkkeren", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
