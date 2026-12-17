// FURINA V17 command crafting: native Telegram port.
import { extraRpg } from './_furina_extra_rpg.js'
export const meta = { title: "crafting", description: "Game ekonomi dan RPG virtual dengan progres tersimpan.", usage: "{prefix}crafting [argumen]", category: "FURINA RPG", emoji: "shop", aliases: [] }
export default function register({registry}) {
  if (registry.get("crafting")) return
  registry.register("crafting", async ctx => {
    try { return await extraRpg(ctx,"crafting") }
    catch (error) { return ctx.client.sendText(ctx.msg.chat.id,`❌ Fitur gagal: ${String(error?.message||error).slice(0,200)}`,{replyTo:ctx.msg.id}) }
  }, {primary:"crafting",description:meta.description,usage:meta.usage,category:meta.category,emoji:meta.emoji})
}
