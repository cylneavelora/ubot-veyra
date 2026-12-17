// Ported from FURINA V17 [fightgriffin]. Compatible with Userbot Celine MTcute.
import { economy } from './_furina_v2_economy.js'
export const meta = { title: "fightgriffin", description: "Port Telegram fightgriffin dari FURINA V17. ", usage: "{prefix}fightgriffin [argumen]", category: "Furina Ekonomi", emoji: "shop", aliases: [] }
export default function register({ registry }) {
  if (registry.get("fightgriffin")) return
  registry.register("fightgriffin", async ctx => {
    try { return await economy(ctx, "fightgriffin") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"fightgriffin", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
