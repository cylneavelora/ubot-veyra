// FURINA V17 command sword: native Telegram port.
import { extraRpg } from './_furina_extra_rpg.js'
export const meta = { title: "sword", description: "Game ekonomi dan RPG virtual dengan progres tersimpan.", usage: "{prefix}sword [argumen]", category: "FURINA RPG", emoji: "shop", aliases: [] }
export default function register({registry}) {
  if (registry.get("sword")) return
  registry.register("sword", async ctx => {
    try { return await extraRpg(ctx,"sword") }
    catch (error) { return ctx.client.sendText(ctx.msg.chat.id,`❌ Fitur gagal: ${String(error?.message||error).slice(0,200)}`,{replyTo:ctx.msg.id}) }
  }, {primary:"sword",description:meta.description,usage:meta.usage,category:meta.category,emoji:meta.emoji})
}
