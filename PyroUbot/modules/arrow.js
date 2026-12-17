// Ported from FURINA V17 [arrow]. Compatible with Userbot Celine MTcute.
import { arcade } from './_furina_v2_games.js'
export const meta = { title: "arrow", description: "Port Telegram arrow dari FURINA V17. ", usage: "{prefix}arrow [argumen]", category: "Furina Game", emoji: "puzzle", aliases: [] }
export default function register({ registry }) {
  if (registry.get("arrow")) return
  registry.register("arrow", async ctx => {
    try { return await arcade(ctx, "arrow") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"arrow", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
