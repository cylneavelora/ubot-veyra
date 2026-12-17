// Ported from FURINA V17 [snake]. Compatible with Userbot Celine MTcute.
import { arcade } from './_furina_v2_games.js'
export const meta = { title: "snake", description: "Port Telegram snake dari FURINA V17. ", usage: "{prefix}snake [argumen]", category: "Furina Game", emoji: "puzzle", aliases: [] }
export default function register({ registry }) {
  if (registry.get("snake")) return
  registry.register("snake", async ctx => {
    try { return await arcade(ctx, "snake") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"snake", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
