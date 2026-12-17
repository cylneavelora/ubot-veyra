// FURINA V17 command rate: native Telegram port.
import { extraTools } from './_furina_extra_tools.js'
export const meta = { title: "rate", description: "Utilitas Telegram tanpa dependensi Baileys.", usage: "{prefix}rate [argumen]", category: "FURINA Telegram Tools", emoji: "info", aliases: [] }
export default function register({registry}) {
  if (registry.get("rate")) return
  registry.register("rate", async ctx => {
    try { return await extraTools(ctx,"rate") }
    catch (error) { return ctx.client.sendText(ctx.msg.chat.id,`❌ Fitur gagal: ${String(error?.message||error).slice(0,200)}`,{replyTo:ctx.msg.id}) }
  }, {primary:"rate",description:meta.description,usage:meta.usage,category:meta.category,emoji:meta.emoji})
}
