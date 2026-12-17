// Ported from FURINA V17 [ayatkursi]. Compatible with Userbot Celine MTcute.
import { miscellaneous } from './_furina_v2_misc.js'
export const meta = { title: "ayatkursi", description: "Port Telegram ayatkursi dari FURINA V17. ", usage: "{prefix}ayatkursi [argumen]", category: "Furina Lainnya", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  if (registry.get("ayatkursi")) return
  registry.register("ayatkursi", async ctx => {
    try { return await miscellaneous(ctx, "ayatkursi") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"ayatkursi", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
