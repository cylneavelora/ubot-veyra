// FURINA V17 command hutang: native Telegram port.
import { extraRpg } from './_furina_extra_rpg.js'
export const meta = { title: "hutang", description: "Game ekonomi dan RPG virtual dengan progres tersimpan.", usage: "{prefix}hutang [argumen]", category: "FURINA RPG", emoji: "shop", aliases: [] }
export default function register({registry}) {
  if (registry.get("hutang")) return
  registry.register("hutang", async ctx => {
    try { return await extraRpg(ctx,"hutang") }
    catch (error) { return ctx.client.sendText(ctx.msg.chat.id,`❌ Fitur gagal: ${String(error?.message||error).slice(0,200)}`,{replyTo:ctx.msg.id}) }
  }, {primary:"hutang",description:meta.description,usage:meta.usage,category:meta.category,emoji:meta.emoji})
}
