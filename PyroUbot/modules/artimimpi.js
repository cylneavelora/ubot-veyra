// FURINA V17 command artimimpi: native Telegram port.
import { extraTools } from './_furina_extra_tools.js'
export const meta = { title: "artimimpi", description: "Utilitas Telegram tanpa dependensi Baileys.", usage: "{prefix}artimimpi [argumen]", category: "FURINA Telegram Tools", emoji: "info", aliases: [] }
export default function register({registry}) {
  if (registry.get("artimimpi")) return
  registry.register("artimimpi", async ctx => {
    try { return await extraTools(ctx,"artimimpi") }
    catch (error) { return ctx.client.sendText(ctx.msg.chat.id,`❌ Fitur gagal: ${String(error?.message||error).slice(0,200)}`,{replyTo:ctx.msg.id}) }
  }, {primary:"artimimpi",description:meta.description,usage:meta.usage,category:meta.category,emoji:meta.emoji})
}
