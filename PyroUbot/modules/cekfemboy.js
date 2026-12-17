// Ported from FURINA V17 [cekfemboy]. Compatible with Userbot Celine MTcute.
import { miscellaneous } from './_furina_v2_misc.js'
export const meta = { title: "cekfemboy", description: "Port Telegram cekfemboy dari FURINA V17. ", usage: "{prefix}cekfemboy [argumen]", category: "Furina Lainnya", emoji: "sparkle", aliases: [] }
export default function register({ registry }) {
  if (registry.get("cekfemboy")) return
  registry.register("cekfemboy", async ctx => {
    try { return await miscellaneous(ctx, "femboy") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"cekfemboy", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
