// FURINA V17 command armor: native Telegram port.
import { extraRpg } from './_furina_extra_rpg.js'
export const meta = { title: "armor", description: "Game ekonomi dan RPG virtual dengan progres tersimpan.", usage: "{prefix}armor [argumen]", category: "FURINA RPG", emoji: "shop", aliases: [] }
export default function register({registry}) {
  if (registry.get("armor")) return
  registry.register("armor", async ctx => {
    try { return await extraRpg(ctx,"armor") }
    catch (error) { return ctx.client.sendText(ctx.msg.chat.id,`❌ Fitur gagal: ${String(error?.message||error).slice(0,200)}`,{replyTo:ctx.msg.id}) }
  }, {primary:"armor",description:meta.description,usage:meta.usage,category:meta.category,emoji:meta.emoji})
}
