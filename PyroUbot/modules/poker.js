// Ported from FURINA V17 [poker]. Compatible with Userbot Celine MTcute.
import { arcade } from './_furina_v2_games.js'
export const meta = { title: "poker", description: "Port Telegram poker dari FURINA V17. ", usage: "{prefix}poker [argumen]", category: "Furina Game", emoji: "puzzle", aliases: [] }
export default function register({ registry }) {
  if (registry.get("poker")) return
  registry.register("poker", async ctx => {
    try { return await arcade(ctx, "poker") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"poker", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
