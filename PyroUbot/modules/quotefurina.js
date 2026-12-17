// Ported from FURINA V17 [quote]. Compatible with Userbot Celine MTcute.
import { miscellaneous } from './_furina_v2_misc.js'
export const meta = { title: "quotefurina", description: "Port Telegram quote dari FURINA V17. ", usage: "{prefix}quotefurina [argumen]", category: "Furina Lainnya", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  if (registry.get("quotefurina")) return
  registry.register("quotefurina", async ctx => {
    try { return await miscellaneous(ctx, "quote") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"quotefurina", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
