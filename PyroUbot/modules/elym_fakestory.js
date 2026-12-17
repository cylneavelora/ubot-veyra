import { elysiaMaker } from './_elysia_maker_core.js'

export const meta = {
  title: "Maker • fakestory",
  description: 'Maker • fakestory',
  usage: "{prefix}fakestory <teks>",
  category: "Elysia • Canvas",
  emoji: "art",
  aliases: ["fakestory"],
  hidden: false
}

export async function run(ctx) {
  try {
    return await elysiaMaker({ ...ctx, command: "fakestory", rawArgs: ctx.rawArgs ?? "" }, "fakestory")
  } catch (e) {
    const msg = "❌ " + String(e?.message || e).slice(0, 160)
    if (ctx.msg?.replyText) return ctx.msg.replyText(msg)
    return ctx.client.sendText(ctx.msg.chat.id, msg, { replyTo: ctx.msg.id })
  }
}
