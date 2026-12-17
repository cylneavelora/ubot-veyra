// FURINA V17 command detiknews: native Telegram port.
import { extraTools } from './_furina_extra_tools.js'
export const meta = { title: "detiknews", description: "Utilitas Telegram tanpa dependensi Baileys.", usage: "{prefix}detiknews [argumen]", category: "FURINA Telegram Tools", emoji: "info", aliases: [] }
export default function register({registry}) {
  if (registry.get("detiknews")) return
  registry.register("detiknews", async ctx => {
    try { return await extraTools(ctx,"detiknews") }
    catch (error) { return ctx.client.sendText(ctx.msg.chat.id,`❌ Fitur gagal: ${String(error?.message||error).slice(0,200)}`,{replyTo:ctx.msg.id}) }
  }, {primary:"detiknews",description:meta.description,usage:meta.usage,category:meta.category,emoji:meta.emoji})
}
