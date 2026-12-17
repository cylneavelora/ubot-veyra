// Ported from FURINA V17 [setpanggilan]. Compatible with Userbot Celine MTcute.
import { romance } from './_furina_v2_waifu.js'
export const meta = { title: "setpanggilan", description: "Port Telegram setpanggilan dari FURINA V17. ", usage: "{prefix}setpanggilan [argumen]", category: "Furina Waifu", emoji: "star", aliases: [] }
export default function register({ registry }) {
  if (registry.get("setpanggilan")) return
  registry.register("setpanggilan", async ctx => {
    try { return await romance(ctx, "setpanggilan") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"setpanggilan", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
