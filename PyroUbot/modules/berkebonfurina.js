// Ported from FURINA V17 [berkebon]. Compatible with Userbot Celine MTcute.
import { economy } from './_furina_v2_economy.js'
export const meta = { title: "berkebonfurina", description: "Port Telegram berkebon dari FURINA V17. ", usage: "{prefix}berkebonfurina [argumen]", category: "Furina Ekonomi", emoji: "shop", aliases: [] }
export default function register({ registry }) {
  if (registry.get("berkebonfurina")) return
  registry.register("berkebonfurina", async ctx => {
    try { return await economy(ctx, "berkebon") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"berkebonfurina", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
