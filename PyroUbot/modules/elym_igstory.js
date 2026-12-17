import { elysiaMaker } from './_elysia_maker_core.js'

export const meta = {
  title: "Maker • igstory",
  description: 'Maker • igstory',
  usage: "{prefix}igstory <teks>",
  category: "Elysia • Canvas",
  emoji: "art",
  aliases: ["igstory"],
  hidden: false
}

export async function run(ctx) {
  try {
    return await elysiaMaker({ ...ctx, command: "igstory", rawArgs: ctx.rawArgs ?? "" }, "igstory")
  } catch (e) {
    const msg = "❌ " + String(e?.message || e).slice(0, 160)
    if (ctx.msg?.replyText) return ctx.msg.replyText(msg)
    return ctx.client.sendText(ctx.msg.chat.id, msg, { replyTo: ctx.msg.id })
  }
}
