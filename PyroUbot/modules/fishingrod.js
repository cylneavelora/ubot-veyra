// FURINA V17 command fishingrod: native Telegram port.
import { extraRpg } from './_furina_extra_rpg.js'
export const meta = { title: "fishingrod", description: "Game ekonomi dan RPG virtual dengan progres tersimpan.", usage: "{prefix}fishingrod [argumen]", category: "FURINA RPG", emoji: "shop", aliases: [] }
export default function register({registry}) {
  if (registry.get("fishingrod")) return
  registry.register("fishingrod", async ctx => {
    try { return await extraRpg(ctx,"fishingrod") }
    catch (error) { return ctx.client.sendText(ctx.msg.chat.id,`❌ Fitur gagal: ${String(error?.message||error).slice(0,200)}`,{replyTo:ctx.msg.id}) }
  }, {primary:"fishingrod",description:meta.description,usage:meta.usage,category:meta.category,emoji:meta.emoji})
}
