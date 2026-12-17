// FURINA V17 command levelinfo: native Telegram port.
import { extraRpg } from './_furina_extra_rpg.js'
export const meta = { title: "levelinfo", description: "Game ekonomi dan RPG virtual dengan progres tersimpan.", usage: "{prefix}levelinfo [argumen]", category: "FURINA RPG", emoji: "shop", aliases: [] }
export default function register({registry}) {
  if (registry.get("levelinfo")) return
  registry.register("levelinfo", async ctx => {
    try { return await extraRpg(ctx,"levelinfo") }
    catch (error) { return ctx.client.sendText(ctx.msg.chat.id,`❌ Fitur gagal: ${String(error?.message||error).slice(0,200)}`,{replyTo:ctx.msg.id}) }
  }, {primary:"levelinfo",description:meta.description,usage:meta.usage,category:meta.category,emoji:meta.emoji})
}
