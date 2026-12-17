// Ported from FURINA V17 [fightkucing]. Compatible with Userbot Celine MTcute.
import { economy } from './_furina_v2_economy.js'
export const meta = { title: "fightkucing", description: "Port Telegram fightkucing dari FURINA V17. ", usage: "{prefix}fightkucing [argumen]", category: "Furina Ekonomi", emoji: "shop", aliases: [] }
export default function register({ registry }) {
  if (registry.get("fightkucing")) return
  registry.register("fightkucing", async ctx => {
    try { return await economy(ctx, "fightkucing") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"fightkucing", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
