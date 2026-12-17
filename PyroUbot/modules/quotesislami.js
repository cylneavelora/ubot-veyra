// Ported from FURINA V17 [quotesislami]. Compatible with Userbot Celine MTcute.
import { miscellaneous } from './_furina_v2_misc.js'
export const meta = { title: "quotesislami", description: "Port Telegram quotesislami dari FURINA V17. ", usage: "{prefix}quotesislami [argumen]", category: "Furina Lainnya", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  if (registry.get("quotesislami")) return
  registry.register("quotesislami", async ctx => {
    try { return await miscellaneous(ctx, "quotesislami") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"quotesislami", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
