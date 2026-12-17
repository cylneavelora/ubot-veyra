// Ported from FURINA V17 [waifujob]. Compatible with Userbot Celine MTcute.
import { romance } from './_furina_v2_waifu.js'
export const meta = { title: "waifujob", description: "Port Telegram waifujob dari FURINA V17. ", usage: "{prefix}waifujob [argumen]", category: "Furina Waifu", emoji: "star", aliases: [] }
export default function register({ registry }) {
  if (registry.get("waifujob")) return
  registry.register("waifujob", async ctx => {
    try { return await romance(ctx, "waifujob") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"waifujob", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
