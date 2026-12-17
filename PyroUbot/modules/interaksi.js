// Ported from FURINA V17 [interaksi]. Compatible with Userbot Celine MTcute.
import { romance } from './_furina_v2_waifu.js'
export const meta = { title: "interaksi", description: "Port Telegram interaksi dari FURINA V17. ", usage: "{prefix}interaksi [argumen]", category: "Furina Waifu", emoji: "star", aliases: [] }
export default function register({ registry }) {
  if (registry.get("interaksi")) return
  registry.register("interaksi", async ctx => {
    try { return await romance(ctx, "interaksi") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"interaksi", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
