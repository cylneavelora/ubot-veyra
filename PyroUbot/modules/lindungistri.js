// Ported from FURINA V17 [lindungistri]. Compatible with Userbot Celine MTcute.
import { romance } from './_furina_v2_waifu.js'
export const meta = { title: "lindungistri", description: "Port Telegram lindungistri dari FURINA V17. ", usage: "{prefix}lindungistri [argumen]", category: "Furina Waifu", emoji: "star", aliases: [] }
export default function register({ registry }) {
  if (registry.get("lindungistri")) return
  registry.register("lindungistri", async ctx => {
    try { return await romance(ctx, "lindungistri") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"lindungistri", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
