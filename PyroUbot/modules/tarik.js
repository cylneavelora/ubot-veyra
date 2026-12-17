// Ported from FURINA V17 [tarik]. Compatible with Userbot Celine MTcute.
import { economy } from './_furina_v2_economy.js'
export const meta = { title: "tarik", description: "Port Telegram tarik dari FURINA V17. ", usage: "{prefix}tarik [argumen]", category: "Furina Ekonomi", emoji: "shop", aliases: [] }
export default function register({ registry }) {
  if (registry.get("tarik")) return
  registry.register("tarik", async ctx => {
    try { return await economy(ctx, "tarik") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"tarik", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
