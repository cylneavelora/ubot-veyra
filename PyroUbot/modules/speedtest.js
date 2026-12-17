// FURINA V17 command speedtest: native Telegram port.
import { extraTools } from './_furina_extra_tools.js'
export const meta = { title: "speedtest", description: "Utilitas Telegram tanpa dependensi Baileys.", usage: "{prefix}speedtest [argumen]", category: "FURINA Telegram Tools", emoji: "info", aliases: [] }
export default function register({registry}) {
  if (registry.get("speedtest")) return
  registry.register("speedtest", async ctx => {
    try { return await extraTools(ctx,"speedtest") }
    catch (error) { return ctx.client.sendText(ctx.msg.chat.id,`❌ Fitur gagal: ${String(error?.message||error).slice(0,200)}`,{replyTo:ctx.msg.id}) }
  }, {primary:"speedtest",description:meta.description,usage:meta.usage,category:meta.category,emoji:meta.emoji})
}
