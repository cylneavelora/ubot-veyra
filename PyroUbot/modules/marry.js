// Ported from FURINA V17 [marry]. Compatible with Userbot Celine MTcute.
import { romance } from './_furina_v2_waifu.js'
export const meta = { title: "marry", description: "Port Telegram marry dari FURINA V17. ", usage: "{prefix}marry [argumen]", category: "Furina Waifu", emoji: "star", aliases: [] }
export default function register({ registry }) {
  if (registry.get("marry")) return
  registry.register("marry", async ctx => {
    try { return await romance(ctx, "marry") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"marry", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
