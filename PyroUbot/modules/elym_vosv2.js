import { elysiaMaker } from './_elysia_maker_core.js'

export const meta = {
  title: "Maker • vosv2",
  description: 'Maker • vosv2',
  usage: "{prefix}vosv2 <teks>",
  category: "Elysia • Canvas",
  emoji: "art",
  aliases: ["vosv2"],
  hidden: false
}

export async function run(ctx) {
  try {
    return await elysiaMaker({ ...ctx, command: "vosv2", rawArgs: ctx.rawArgs ?? "" }, "vosv2")
  } catch (e) {
    const msg = "❌ " + String(e?.message || e).slice(0, 160)
    if (ctx.msg?.replyText) return ctx.msg.replyText(msg)
    return ctx.client.sendText(ctx.msg.chat.id, msg, { replyTo: ctx.msg.id })
  }
}
