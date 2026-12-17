// Ported from FURINA V17 [battle]. Compatible with Userbot Celine MTcute.
import { arcade } from './_furina_v2_games.js'
export const meta = { title: "battle", description: "Port Telegram battle dari FURINA V17. ", usage: "{prefix}battle [argumen]", category: "Furina Game", emoji: "puzzle", aliases: [] }
export default function register({ registry }) {
  if (registry.get("battle")) return
  registry.register("battle", async ctx => {
    try { return await arcade(ctx, "battle") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"battle", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
