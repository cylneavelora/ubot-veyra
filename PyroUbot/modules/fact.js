// Ported from FURINA V17 [fact]. Compatible with Userbot Celine MTcute.
import { miscellaneous } from './_furina_v2_misc.js'
export const meta = { title: "fact", description: "Port Telegram fact dari FURINA V17. ", usage: "{prefix}fact [argumen]", category: "Furina Lainnya", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  if (registry.get("fact")) return
  registry.register("fact", async ctx => {
    try { return await miscellaneous(ctx, "fact") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"fact", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
