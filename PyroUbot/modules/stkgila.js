// Ported from FURINA V17 [stkgila]. Compatible with Userbot Celine MTcute.
import { miscellaneous } from './_furina_v2_misc.js'
export const meta = { title: "stkgila", description: "Port Telegram stkgila dari FURINA V17. Versi teks Telegram.", usage: "{prefix}stkgila [argumen]", category: "Furina Lainnya", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  if (registry.get("stkgila")) return
  registry.register("stkgila", async ctx => {
    try { return await miscellaneous(ctx, "stkgila") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"stkgila", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
