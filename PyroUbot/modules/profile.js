// FURINA V17 command profile: native Telegram port.
import { extraTools } from './_furina_extra_tools.js'
export const meta = { title: "profile", description: "Utilitas Telegram tanpa dependensi Baileys.", usage: "{prefix}profile [argumen]", category: "FURINA Telegram Tools", emoji: "info", aliases: [] }
export default function register({registry}) {
  if (registry.get("profile")) return
  registry.register("profile", async ctx => {
    try { return await extraTools(ctx,"profile") }
    catch (error) { return ctx.client.sendText(ctx.msg.chat.id,`❌ Fitur gagal: ${String(error?.message||error).slice(0,200)}`,{replyTo:ctx.msg.id}) }
  }, {primary:"profile",description:meta.description,usage:meta.usage,category:meta.category,emoji:meta.emoji})
}
