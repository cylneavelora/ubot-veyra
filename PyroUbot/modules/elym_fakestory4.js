import { elysiaMaker } from './_elysia_maker_core.js'

export const meta = {
  title: "Maker • fakestory4",
  description: 'Maker • fakestory4',
  usage: "{prefix}fakestory4 <teks>",
  category: "Elysia • Canvas",
  emoji: "art",
  aliases: ["fakestory4"],
  hidden: false
}

export async function run(ctx) {
  try {
    return await elysiaMaker({ ...ctx, command: "fakestory4", rawArgs: ctx.rawArgs ?? "" }, "fakestory4")
  } catch (e) {
    const msg = "❌ " + String(e?.message || e).slice(0, 160)
    if (ctx.msg?.replyText) return ctx.msg.replyText(msg)
    return ctx.client.sendText(ctx.msg.chat.id, msg, { replyTo: ctx.msg.id })
  }
}
