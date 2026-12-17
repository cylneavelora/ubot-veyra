import { elysiaMaker } from './_elysia_maker_core.js'

export const meta = {
  title: "Maker • matrixcard",
  description: 'Maker • matrixcard',
  usage: "{prefix}matrixcard <teks>",
  category: "Elysia • Maker",
  emoji: "art",
  aliases: ["matrixcard"],
  hidden: false
}

export async function run(ctx) {
  try {
    return await elysiaMaker({ ...ctx, command: "matrixcard", rawArgs: ctx.rawArgs ?? "" }, "matrixcard")
  } catch (e) {
    const msg = "❌ " + String(e?.message || e).slice(0, 160)
    if (ctx.msg?.replyText) return ctx.msg.replyText(msg)
    return ctx.client.sendText(ctx.msg.chat.id, msg, { replyTo: ctx.msg.id })
  }
}
