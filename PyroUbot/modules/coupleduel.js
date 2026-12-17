// Ported from FURINA V17 [coupleduel]. Compatible with Userbot Celine MTcute.
import { romance } from './_furina_v2_waifu.js'
export const meta = { title: "coupleduel", description: "Port Telegram coupleduel dari FURINA V17. ", usage: "{prefix}coupleduel [argumen]", category: "Furina Waifu", emoji: "star", aliases: [] }
export default function register({ registry }) {
  if (registry.get("coupleduel")) return
  registry.register("coupleduel", async ctx => {
    try { return await romance(ctx, "coupleduel") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"coupleduel", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
