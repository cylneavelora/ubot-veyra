// Ported from FURINA V17 [ghstalk]. Compatible with Userbot Celine MTcute.
import { miscellaneous } from './_furina_v2_misc.js'
export const meta = { title: "ghstalk", description: "Port Telegram ghstalk dari FURINA V17. ", usage: "{prefix}ghstalk [argumen]", category: "Furina Lainnya", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  if (registry.get("ghstalk")) return
  registry.register("ghstalk", async ctx => {
    try { return await miscellaneous(ctx, "ghstalk") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"ghstalk", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
