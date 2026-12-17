// FURINA V17 command pasar: native Telegram port.
import { extraRpg } from './_furina_extra_rpg.js'
export const meta = { title: "pasar", description: "Game ekonomi dan RPG virtual dengan progres tersimpan.", usage: "{prefix}pasar [argumen]", category: "FURINA RPG", emoji: "shop", aliases: [] }
export default function register({registry}) {
  if (registry.get("pasar")) return
  registry.register("pasar", async ctx => {
    try { return await extraRpg(ctx,"pasar") }
    catch (error) { return ctx.client.sendText(ctx.msg.chat.id,`❌ Fitur gagal: ${String(error?.message||error).slice(0,200)}`,{replyTo:ctx.msg.id}) }
  }, {primary:"pasar",description:meta.description,usage:meta.usage,category:meta.category,emoji:meta.emoji})
}
