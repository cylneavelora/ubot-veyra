// Ported from FURINA V17 [fakewafat]. Compatible with Userbot Celine MTcute.
import { miscellaneous } from './_furina_v2_misc.js'
export const meta = { title: "fakewafat", description: "Port Telegram fakewafat dari FURINA V17. ", usage: "{prefix}fakewafat [argumen]", category: "Furina Lainnya", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  if (registry.get("fakewafat")) return
  registry.register("fakewafat", async ctx => {
    try { return await miscellaneous(ctx, "fakewafat") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"fakewafat", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
