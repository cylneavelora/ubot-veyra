// Ported from FURINA V17 [blackshop]. Compatible with Userbot Celine MTcute.
import { economy } from './_furina_v2_economy.js'
export const meta = { title: "blackshop", description: "Port Telegram blackshop dari FURINA V17. ", usage: "{prefix}blackshop [argumen]", category: "Furina Ekonomi", emoji: "shop", aliases: [] }
export default function register({ registry }) {
  if (registry.get("blackshop")) return
  registry.register("blackshop", async ctx => {
    try { return await economy(ctx, "blackshop") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"blackshop", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
