// Ported from FURINA V17 [qwa]. Compatible with Userbot Celine MTcute.
import { miscellaneous } from './_furina_v2_misc.js'
export const meta = { title: "qwa", description: "Port Telegram qwa dari FURINA V17. ", usage: "{prefix}qwa [argumen]", category: "Furina Lainnya", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  if (registry.get("qwa")) return
  registry.register("qwa", async ctx => {
    try { return await miscellaneous(ctx, "qwa") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"qwa", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
