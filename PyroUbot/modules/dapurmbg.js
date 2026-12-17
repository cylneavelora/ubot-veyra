// Ported from FURINA V17 [dapurmbg]. Compatible with Userbot Celine MTcute.
import { economy } from './_furina_v2_economy.js'
export const meta = { title: "dapurmbg", description: "Port Telegram dapurmbg dari FURINA V17. ", usage: "{prefix}dapurmbg [argumen]", category: "Furina Ekonomi", emoji: "shop", aliases: [] }
export default function register({ registry }) {
  if (registry.get("dapurmbg")) return
  registry.register("dapurmbg", async ctx => {
    try { return await economy(ctx, "dapurmbg") }
    catch(err) {
      return ctx.client.sendText(ctx.msg.chat.id,'❌ '+String(err?.message||err).slice(0,200),{replyTo:ctx.msg.id})
    }
  }, { primary:"dapurmbg", description:meta.description, usage:meta.usage, category:meta.category, emoji:meta.emoji })
}
