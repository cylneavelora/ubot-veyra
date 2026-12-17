// FURINA V17 command maling: native Telegram port.
import { extraRpg } from './_furina_extra_rpg.js'
export const meta = { title: "maling", description: "Game ekonomi dan RPG virtual dengan progres tersimpan.", usage: "{prefix}maling [argumen]", category: "FURINA RPG", emoji: "shop", aliases: [] }
export default function register({registry}) {
  if (registry.get("maling")) return
  registry.register("maling", async ctx => {
    try { return await extraRpg(ctx,"maling") }
    catch (error) { return ctx.client.sendText(ctx.msg.chat.id,`❌ Fitur gagal: ${String(error?.message||error).slice(0,200)}`,{replyTo:ctx.msg.id}) }
  }, {primary:"maling",description:meta.description,usage:meta.usage,category:meta.category,emoji:meta.emoji})
}
