// Ported from FURINA V17 [cekself]. Compatible with Userbot Celine MTcute.
import { miscellaneous } from './_furina_v2_misc.js'
export const meta = { title: "cekself", description: "Port Telegram cekself dari FURINA V17. ", usage: "{prefix}cekself [argumen]", category: "Furina Lainnya", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  if (registry.get("cekself")) return
  registry.register("cekself", async ctx => {
    try { return await miscellaneous(ctx, "cekself") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"cekself", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
