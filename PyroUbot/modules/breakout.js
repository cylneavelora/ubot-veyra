// Ported from FURINA V17 [breakout]. Compatible with Userbot Celine MTcute.
import { arcade } from './_furina_v2_games.js'
export const meta = { title: "breakout", description: "Port Telegram breakout dari FURINA V17. ", usage: "{prefix}breakout [argumen]", category: "Furina Game", emoji: "puzzle", aliases: [] }
export default function register({ registry }) {
  if (registry.get("breakout")) return
  registry.register("breakout", async ctx => {
    try { return await arcade(ctx, "breakout") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"breakout", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
