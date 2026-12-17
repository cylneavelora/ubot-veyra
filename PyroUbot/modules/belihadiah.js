// Ported from FURINA V17 [belihadiah]. Compatible with Userbot Celine MTcute.
import { romance } from './_furina_v2_waifu.js'
export const meta = { title: "belihadiah", description: "Port Telegram belihadiah dari FURINA V17. ", usage: "{prefix}belihadiah [argumen]", category: "Furina Waifu", emoji: "star", aliases: [] }
export default function register({ registry }) {
  if (registry.get("belihadiah")) return
  registry.register("belihadiah", async ctx => {
    try { return await romance(ctx, "belihadiah") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"belihadiah", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
