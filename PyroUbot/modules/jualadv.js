// Ported from FURINA V17 [jualadv]. Compatible with Userbot Celine MTcute.
import { romance } from './_furina_v2_waifu.js'
export const meta = { title: "jualadv", description: "Port Telegram jualadv dari FURINA V17. ", usage: "{prefix}jualadv [argumen]", category: "Furina Waifu", emoji: "star", aliases: [] }
export default function register({ registry }) {
  if (registry.get("jualadv")) return
  registry.register("jualadv", async ctx => {
    try { return await romance(ctx, "jualadv") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"jualadv", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
