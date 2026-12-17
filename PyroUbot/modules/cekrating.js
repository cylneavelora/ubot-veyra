// Ported from FURINA V17 [cekrating]. Compatible with Userbot Celine MTcute.
import { miscellaneous } from './_furina_v2_misc.js'
export const meta = { title: "cekrating", description: "Port Telegram cekrating dari FURINA V17. ", usage: "{prefix}cekrating [argumen]", category: "Furina Lainnya", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  if (registry.get("cekrating")) return
  registry.register("cekrating", async ctx => {
    try { return await miscellaneous(ctx, "cekrating") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"cekrating", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
