// Ported from FURINA V17 [stkganteng]. Compatible with Userbot Celine MTcute.
import { miscellaneous } from './_furina_v2_misc.js'
export const meta = { title: "stkganteng", description: "Port Telegram stkganteng dari FURINA V17. Versi teks Telegram.", usage: "{prefix}stkganteng [argumen]", category: "Furina Lainnya", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  if (registry.get("stkganteng")) return
  registry.register("stkganteng", async ctx => {
    try { return await miscellaneous(ctx, "stkganteng") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"stkganteng", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
