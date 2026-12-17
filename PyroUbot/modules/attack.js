// FURINA V17 command attack: native Telegram port.
import { extraRpg } from './_furina_extra_rpg.js'
export const meta = { title: "attack", description: "Game ekonomi dan RPG virtual dengan progres tersimpan.", usage: "{prefix}attack [argumen]", category: "FURINA RPG", emoji: "shop", aliases: [] }
export default function register({registry}) {
  if (registry.get("attack")) return
  registry.register("attack", async ctx => {
    try { return await extraRpg(ctx,"attack") }
    catch (error) { return ctx.client.sendText(ctx.msg.chat.id,`❌ Fitur gagal: ${String(error?.message||error).slice(0,200)}`,{replyTo:ctx.msg.id}) }
  }, {primary:"attack",description:meta.description,usage:meta.usage,category:meta.category,emoji:meta.emoji})
}
