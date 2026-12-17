// Ported from FURINA V17 [tetris]. Compatible with Userbot Celine MTcute.
import { arcade } from './_furina_v2_games.js'
export const meta = { title: "tetris", description: "Port Telegram tetris dari FURINA V17. ", usage: "{prefix}tetris [argumen]", category: "Furina Game", emoji: "puzzle", aliases: [] }
export default function register({ registry }) {
  if (registry.get("tetris")) return
  registry.register("tetris", async ctx => {
    try { return await arcade(ctx, "tetris") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"tetris", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
