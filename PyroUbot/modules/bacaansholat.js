// Ported from FURINA V17 [bacaansholat]. Compatible with Userbot Celine MTcute.
import { miscellaneous } from './_furina_v2_misc.js'
export const meta = { title: "bacaansholat", description: "Port Telegram bacaansholat dari FURINA V17. ", usage: "{prefix}bacaansholat [argumen]", category: "Furina Lainnya", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  if (registry.get("bacaansholat")) return
  registry.register("bacaansholat", async ctx => {
    try { return await miscellaneous(ctx, "bacaansholat") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"bacaansholat", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
