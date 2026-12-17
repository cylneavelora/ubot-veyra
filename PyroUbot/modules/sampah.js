// FURINA V17 command sampah: native Telegram port.
import { extraRpg } from './_furina_extra_rpg.js'
export const meta = { title: "sampah", description: "Game ekonomi dan RPG virtual dengan progres tersimpan.", usage: "{prefix}sampah [argumen]", category: "FURINA RPG", emoji: "shop", aliases: [] }
export default function register({registry}) {
  if (registry.get("sampah")) return
  registry.register("sampah", async ctx => {
    try { return await extraRpg(ctx,"sampah") }
    catch (error) { return ctx.client.sendText(ctx.msg.chat.id,`❌ Fitur gagal: ${String(error?.message||error).slice(0,200)}`,{replyTo:ctx.msg.id}) }
  }, {primary:"sampah",description:meta.description,usage:meta.usage,category:meta.category,emoji:meta.emoji})
}
