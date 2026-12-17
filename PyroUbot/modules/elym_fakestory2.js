import { elysiaMaker } from './_elysia_maker_core.js'

export const meta = {
  title: "Maker • fakestory2",
  description: 'Maker • fakestory2',
  usage: "{prefix}fakestory2 <teks>",
  category: "Elysia • Canvas",
  emoji: "art",
  aliases: ["fakestory2"],
  hidden: false
}

export async function run(ctx) {
  try {
    return await elysiaMaker({ ...ctx, command: "fakestory2", rawArgs: ctx.rawArgs ?? "" }, "fakestory2")
  } catch (e) {
    const msg = "❌ " + String(e?.message || e).slice(0, 160)
    if (ctx.msg?.replyText) return ctx.msg.replyText(msg)
    return ctx.client.sendText(ctx.msg.chat.id, msg, { replyTo: ctx.msg.id })
  }
}
