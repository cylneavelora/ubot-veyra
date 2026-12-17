// FURINA V17 command jual: native Telegram port.
import { extraRpg } from './_furina_extra_rpg.js'
export const meta = { title: "jual", description: "Game ekonomi dan RPG virtual dengan progres tersimpan.", usage: "{prefix}jual [argumen]", category: "FURINA RPG", emoji: "shop", aliases: [] }
export default function register({registry}) {
  if (registry.get("jual")) return
  registry.register("jual", async ctx => {
    try { return await extraRpg(ctx,"jual") }
    catch (error) { return ctx.client.sendText(ctx.msg.chat.id,`❌ Fitur gagal: ${String(error?.message||error).slice(0,200)}`,{replyTo:ctx.msg.id}) }
  }, {primary:"jual",description:meta.description,usage:meta.usage,category:meta.category,emoji:meta.emoji})
}
