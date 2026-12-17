// Ported from FURINA V17 [wanted]. Compatible with Userbot Celine MTcute.
import { miscellaneous } from './_furina_v2_misc.js'
export const meta = { title: "wantedfurina", description: "Port Telegram wanted dari FURINA V17. ", usage: "{prefix}wantedfurina [argumen]", category: "Furina Lainnya", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  if (registry.get("wantedfurina")) return
  registry.register("wantedfurina", async ctx => {
    try { return await miscellaneous(ctx, "wanted") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"wantedfurina", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
