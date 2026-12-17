// FURINA V17 command quotly: native Telegram port.
import { extraTools } from './_furina_extra_tools.js'
export const meta = { title: "quotly", description: "Utilitas Telegram tanpa dependensi Baileys.", usage: "{prefix}quotly [argumen]", category: "FURINA Telegram Tools", emoji: "info", aliases: [] }
export default function register({registry}) {
  if (registry.get("quotly")) return
  registry.register("quotly", async ctx => {
    try { return await extraTools(ctx,"quotly") }
    catch (error) { return ctx.client.sendText(ctx.msg.chat.id,`❌ Fitur gagal: ${String(error?.message||error).slice(0,200)}`,{replyTo:ctx.msg.id}) }
  }, {primary:"quotly",description:meta.description,usage:meta.usage,category:meta.category,emoji:meta.emoji})
}
