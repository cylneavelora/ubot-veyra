// Ported from FURINA V17 [mywaifu]. Compatible with Userbot Celine MTcute.
import { romance } from './_furina_v2_waifu.js'
export const meta = { title: "mywaifu", description: "Port Telegram mywaifu dari FURINA V17. ", usage: "{prefix}mywaifu [argumen]", category: "Furina Waifu", emoji: "star", aliases: [] }
export default function register({ registry }) {
  if (registry.get("mywaifu")) return
  registry.register("mywaifu", async ctx => {
    try { return await romance(ctx, "mywaifu") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"mywaifu", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
