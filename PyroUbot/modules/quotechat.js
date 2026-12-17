// FURINA V17 command quotechat: native Telegram port.
import { extraTools } from './_furina_extra_tools.js'
export const meta = { title: "quotechat", description: "Utilitas Telegram tanpa dependensi Baileys.", usage: "{prefix}quotechat [argumen]", category: "FURINA Telegram Tools", emoji: "info", aliases: [] }
export default function register({registry}) {
  if (registry.get("quotechat")) return
  registry.register("quotechat", async ctx => {
    try { return await extraTools(ctx,"quotechat") }
    catch (error) { return ctx.client.sendText(ctx.msg.chat.id,`❌ Fitur gagal: ${String(error?.message||error).slice(0,200)}`,{replyTo:ctx.msg.id}) }
  }, {primary:"quotechat",description:meta.description,usage:meta.usage,category:meta.category,emoji:meta.emoji})
}
