// FURINA V17 command checklink: native Telegram port.
import { extraTools } from './_furina_extra_tools.js'
export const meta = { title: "checklink", description: "Utilitas Telegram tanpa dependensi Baileys.", usage: "{prefix}checklink [argumen]", category: "FURINA Telegram Tools", emoji: "info", aliases: [] }
export default function register({registry}) {
  if (registry.get("checklink")) return
  registry.register("checklink", async ctx => {
    try { return await extraTools(ctx,"checklink") }
    catch (error) { return ctx.client.sendText(ctx.msg.chat.id,`❌ Fitur gagal: ${String(error?.message||error).slice(0,200)}`,{replyTo:ctx.msg.id}) }
  }, {primary:"checklink",description:meta.description,usage:meta.usage,category:meta.category,emoji:meta.emoji})
}
