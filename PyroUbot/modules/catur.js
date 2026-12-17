// Ported from FURINA V17 [catur]. Compatible with Userbot Celine MTcute.
import { arcade } from './_furina_v2_games.js'
export const meta = { title: "catur", description: "Port Telegram catur dari FURINA V17. ", usage: "{prefix}catur [argumen]", category: "Furina Game", emoji: "puzzle", aliases: [] }
export default function register({ registry }) {
  if (registry.get("catur")) return
  registry.register("catur", async ctx => {
    try { return await arcade(ctx, "catur") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"catur", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
