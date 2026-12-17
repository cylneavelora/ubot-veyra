// Ported from FURINA V17 [assalamualaikum]. Compatible with Userbot Celine MTcute.
import { miscellaneous } from './_furina_v2_misc.js'
export const meta = { title: "assalamualaikum", description: "Port Telegram assalamualaikum dari FURINA V17. ", usage: "{prefix}assalamualaikum [argumen]", category: "Furina Lainnya", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  if (registry.get("assalamualaikum")) return
  registry.register("assalamualaikum", async ctx => {
    try { return await miscellaneous(ctx, "assalamualaikum") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"assalamualaikum", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
