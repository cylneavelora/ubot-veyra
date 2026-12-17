// Ported from FURINA V17 [mulung]. Compatible with Userbot Celine MTcute.
import { economy } from './_furina_v2_economy.js'
export const meta = { title: "mulungfurina", description: "Port Telegram mulung dari FURINA V17. ", usage: "{prefix}mulungfurina [argumen]", category: "Furina Ekonomi", emoji: "shop", aliases: [] }
export default function register({ registry }) {
  if (registry.get("mulungfurina")) return
  registry.register("mulungfurina", async ctx => {
    try { return await economy(ctx, "mulung") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"mulungfurina", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
