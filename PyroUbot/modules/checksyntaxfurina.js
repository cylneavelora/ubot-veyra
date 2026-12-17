// Ported from FURINA V17 [checksyntax]. Compatible with Userbot Celine MTcute.
import { miscellaneous } from './_furina_v2_misc.js'
export const meta = { title: "checksyntaxfurina", description: "Port Telegram checksyntax dari FURINA V17. ", usage: "{prefix}checksyntaxfurina [argumen]", category: "Furina Lainnya", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  if (registry.get("checksyntaxfurina")) return
  registry.register("checksyntaxfurina", async ctx => {
    try { return await miscellaneous(ctx, "checksyntax") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"checksyntaxfurina", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
