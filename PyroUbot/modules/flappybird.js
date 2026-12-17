// Ported from FURINA V17 [flappybird]. Compatible with Userbot Celine MTcute.
import { arcade } from './_furina_v2_games.js'
export const meta = { title: "flappybird", description: "Port Telegram flappybird dari FURINA V17. ", usage: "{prefix}flappybird [argumen]", category: "Furina Game", emoji: "puzzle", aliases: [] }
export default function register({ registry }) {
  if (registry.get("flappybird")) return
  registry.register("flappybird", async ctx => {
    try { return await arcade(ctx, "flappybird") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"flappybird", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
