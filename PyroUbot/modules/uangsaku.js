// Ported from FURINA V17 [uangsaku]. Compatible with Userbot Celine MTcute.
import { romance } from './_furina_v2_waifu.js'
export const meta = { title: "uangsaku", description: "Port Telegram uangsaku dari FURINA V17. ", usage: "{prefix}uangsaku [argumen]", category: "Furina Waifu", emoji: "star", aliases: [] }
export default function register({ registry }) {
  if (registry.get("uangsaku")) return
  registry.register("uangsaku", async ctx => {
    try { return await romance(ctx, "uangsaku") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"uangsaku", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
