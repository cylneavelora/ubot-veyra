// FURINA V17 command deposit: native Telegram port.
import { extraRpg } from './_furina_extra_rpg.js'
export const meta = { title: "depositfurina", description: "Game ekonomi dan RPG virtual dengan progres tersimpan.", usage: "{prefix}depositfurina [argumen]", category: "FURINA RPG", emoji: "shop", aliases: [] }
export default function register({registry}) {
  if (registry.get("depositfurina")) return
  registry.register("depositfurina", async ctx => {
    try { return await extraRpg(ctx,"deposit") }
    catch (error) { return ctx.client.sendText(ctx.msg.chat.id,`❌ Fitur gagal: ${String(error?.message||error).slice(0,200)}`,{replyTo:ctx.msg.id}) }
  }, {primary:"depositfurina",description:meta.description,usage:meta.usage,category:meta.category,emoji:meta.emoji})
}
