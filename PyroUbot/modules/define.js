// Ported from FURINA V17 [define]. Compatible with Userbot Celine MTcute.
import { miscellaneous } from './_furina_v2_misc.js'
export const meta = { title: "define", description: "Port Telegram define dari FURINA V17. ", usage: "{prefix}define [argumen]", category: "Furina Lainnya", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  if (registry.get("define")) return
  registry.register("define", async ctx => {
    try { return await miscellaneous(ctx, "define") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"define", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
