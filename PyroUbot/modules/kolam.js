// FURINA V17 command kolam: native Telegram port.
import { extraRpg } from './_furina_extra_rpg.js'
export const meta = { title: "kolam", description: "Game ekonomi dan RPG virtual dengan progres tersimpan.", usage: "{prefix}kolam [argumen]", category: "FURINA RPG", emoji: "shop", aliases: [] }
export default function register({registry}) {
  if (registry.get("kolam")) return
  registry.register("kolam", async ctx => {
    try { return await extraRpg(ctx,"kolam") }
    catch (error) { return ctx.client.sendText(ctx.msg.chat.id,`❌ Fitur gagal: ${String(error?.message||error).slice(0,200)}`,{replyTo:ctx.msg.id}) }
  }, {primary:"kolam",description:meta.description,usage:meta.usage,category:meta.category,emoji:meta.emoji})
}
