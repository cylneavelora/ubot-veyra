// Ported from FURINA V17 [niatsholat]. Compatible with Userbot Celine MTcute.
import { miscellaneous } from './_furina_v2_misc.js'
export const meta = { title: "niatsholatfurina", description: "Port Telegram niatsholat dari FURINA V17. ", usage: "{prefix}niatsholatfurina [argumen]", category: "Furina Lainnya", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  if (registry.get("niatsholatfurina")) return
  registry.register("niatsholatfurina", async ctx => {
    try { return await miscellaneous(ctx, "niatsholat") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"niatsholatfurina", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
