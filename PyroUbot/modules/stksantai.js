// Ported from FURINA V17 [stksantai]. Compatible with Userbot Celine MTcute.
import { miscellaneous } from './_furina_v2_misc.js'
export const meta = { title: "stksantai", description: "Port Telegram stksantai dari FURINA V17. Versi teks Telegram.", usage: "{prefix}stksantai [argumen]", category: "Furina Lainnya", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  if (registry.get("stksantai")) return
  registry.register("stksantai", async ctx => {
    try { return await miscellaneous(ctx, "stksantai") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"stksantai", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
