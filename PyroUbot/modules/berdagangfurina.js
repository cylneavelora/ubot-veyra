// Ported from FURINA V17 [berdagang]. Compatible with Userbot Celine MTcute.
import { economy } from './_furina_v2_economy.js'
export const meta = { title: "berdagangfurina", description: "Port Telegram berdagang dari FURINA V17. ", usage: "{prefix}berdagangfurina [argumen]", category: "Furina Ekonomi", emoji: "shop", aliases: [] }
export default function register({ registry }) {
  if (registry.get("berdagangfurina")) return
  registry.register("berdagangfurina", async ctx => {
    try { return await economy(ctx, "berdagang") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"berdagangfurina", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
