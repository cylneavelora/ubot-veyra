// Ported from FURINA V17 [doatahlil]. Compatible with Userbot Celine MTcute.
import { miscellaneous } from './_furina_v2_misc.js'
export const meta = { title: "doatahlil", description: "Port Telegram doatahlil dari FURINA V17. ", usage: "{prefix}doatahlil [argumen]", category: "Furina Lainnya", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  if (registry.get("doatahlil")) return
  registry.register("doatahlil", async ctx => {
    try { return await miscellaneous(ctx, "doatahlil") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"doatahlil", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
