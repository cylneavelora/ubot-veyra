// Ported from FURINA V17 [ulartangga]. Compatible with Userbot Celine MTcute.
import { arcade } from './_furina_v2_games.js'
export const meta = { title: "ulartangga", description: "Port Telegram ulartangga dari FURINA V17. ", usage: "{prefix}ulartangga [argumen]", category: "Furina Game", emoji: "puzzle", aliases: [] }
export default function register({ registry }) {
  if (registry.get("ulartangga")) return
  registry.register("ulartangga", async ctx => {
    try { return await arcade(ctx, "ulartangga") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"ulartangga", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
