// FURINA V17 command bonus: native Telegram port.
import { extraRpg } from './_furina_extra_rpg.js'
export const meta = { title: "bonus", description: "Game ekonomi dan RPG virtual dengan progres tersimpan.", usage: "{prefix}bonus [argumen]", category: "FURINA RPG", emoji: "shop", aliases: [] }
export default function register({registry}) {
  if (registry.get("bonus")) return
  registry.register("bonus", async ctx => {
    try { return await extraRpg(ctx,"bonus") }
    catch (error) { return ctx.client.sendText(ctx.msg.chat.id,`❌ Fitur gagal: ${String(error?.message||error).slice(0,200)}`,{replyTo:ctx.msg.id}) }
  }, {primary:"bonus",description:meta.description,usage:meta.usage,category:meta.category,emoji:meta.emoji})
}
