// Ported from FURINA V17 [dungeon]. Compatible with Userbot Celine MTcute.
import { economy } from './_furina_v2_economy.js'
export const meta = { title: "dungeonfurina", description: "Port Telegram dungeon dari FURINA V17. ", usage: "{prefix}dungeonfurina [argumen]", category: "Furina Ekonomi", emoji: "shop", aliases: [] }
export default function register({ registry }) {
  if (registry.get("dungeonfurina")) return
  registry.register("dungeonfurina", async ctx => {
    try { return await economy(ctx, "dungeon") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"dungeonfurina", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
