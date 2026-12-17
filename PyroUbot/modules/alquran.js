// Ported from FURINA V17 [alquran]. Compatible with Userbot Celine MTcute.
import { miscellaneous } from './_furina_v2_misc.js'
export const meta = { title: "alquran", description: "Port Telegram alquran dari FURINA V17. ", usage: "{prefix}alquran [argumen]", category: "Furina Lainnya", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  if (registry.get("alquran")) return
  registry.register("alquran", async ctx => {
    try { return await miscellaneous(ctx, "alquran") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"alquran", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
