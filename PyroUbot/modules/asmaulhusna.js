// Ported from FURINA V17 [asmaulhusna]. Compatible with Userbot Celine MTcute.
import { miscellaneous } from './_furina_v2_misc.js'
export const meta = { title: "asmaulhusna", description: "Port Telegram asmaulhusna dari FURINA V17. ", usage: "{prefix}asmaulhusna [argumen]", category: "Furina Lainnya", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  if (registry.get("asmaulhusna")) return
  registry.register("asmaulhusna", async ctx => {
    try { return await miscellaneous(ctx, "asmaulhusna") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"asmaulhusna", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
