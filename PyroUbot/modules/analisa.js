// Ported from FURINA V17 [analisa]. Compatible with Userbot Celine MTcute.
import { miscellaneous } from './_furina_v2_misc.js'
export const meta = { title: "analisa", description: "Port Telegram analisa dari FURINA V17. ", usage: "{prefix}analisa [argumen]", category: "Furina Lainnya", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  if (registry.get("analisa")) return
  registry.register("analisa", async ctx => {
    try { return await miscellaneous(ctx, "analisa") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"analisa", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
