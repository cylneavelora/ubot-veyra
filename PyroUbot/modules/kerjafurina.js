// Ported from FURINA V17 [kerja]. Compatible with Userbot Celine MTcute.
import { economy } from './_furina_v2_economy.js'
export const meta = { title: "kerjafurina", description: "Port Telegram kerja dari FURINA V17. ", usage: "{prefix}kerjafurina [argumen]", category: "Furina Ekonomi", emoji: "shop", aliases: [] }
export default function register({ registry }) {
  if (registry.get("kerjafurina")) return
  registry.register("kerjafurina", async ctx => {
    try { return await economy(ctx, "kerja") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"kerjafurina", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
