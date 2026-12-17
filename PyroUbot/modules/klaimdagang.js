// Ported from FURINA V17 [klaimdagang]. Compatible with Userbot Celine MTcute.
import { economy } from './_furina_v2_economy.js'
export const meta = { title: "klaimdagang", description: "Port Telegram klaimdagang dari FURINA V17. ", usage: "{prefix}klaimdagang [argumen]", category: "Furina Ekonomi", emoji: "shop", aliases: [] }
export default function register({ registry }) {
  if (registry.get("klaimdagang")) return
  registry.register("klaimdagang", async ctx => {
    try { return await economy(ctx, "klaimdagang") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"klaimdagang", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
