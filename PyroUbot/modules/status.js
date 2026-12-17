// FURINA V17 command status: native Telegram port.
import { extraTools } from './_furina_extra_tools.js'
export const meta = { title: "status", description: "Utilitas Telegram tanpa dependensi Baileys.", usage: "{prefix}status [argumen]", category: "FURINA Telegram Tools", emoji: "info", aliases: [] }
export default function register({registry}) {
  if (registry.get("status")) return
  registry.register("status", async ctx => {
    try { return await extraTools(ctx,"status") }
    catch (error) { return ctx.client.sendText(ctx.msg.chat.id,`❌ Fitur gagal: ${String(error?.message||error).slice(0,200)}`,{replyTo:ctx.msg.id}) }
  }, {primary:"status",description:meta.description,usage:meta.usage,category:meta.category,emoji:meta.emoji})
}
