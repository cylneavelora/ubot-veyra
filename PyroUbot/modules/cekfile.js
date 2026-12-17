// Ported from FURINA V17 [cekfile]. Compatible with Userbot Celine MTcute.
import { miscellaneous } from './_furina_v2_misc.js'
export const meta = { title: "cekfile", description: "Port Telegram cekfile dari FURINA V17. ", usage: "{prefix}cekfile [argumen]", category: "Furina Lainnya", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  if (registry.get("cekfile")) return
  registry.register("cekfile", async ctx => {
    try { return await miscellaneous(ctx, "cekfile") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"cekfile", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
