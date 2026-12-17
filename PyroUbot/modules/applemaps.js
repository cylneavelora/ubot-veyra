// Ported from FURINA V17 [applemaps]. Compatible with Userbot Celine MTcute.
import { miscellaneous } from './_furina_v2_misc.js'
export const meta = { title: "applemaps", description: "Port Telegram applemaps dari FURINA V17. ", usage: "{prefix}applemaps [argumen]", category: "Furina Lainnya", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  if (registry.get("applemaps")) return
  registry.register("applemaps", async ctx => {
    try { return await miscellaneous(ctx, "applemaps") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"applemaps", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
