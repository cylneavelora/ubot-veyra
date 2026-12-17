import { elysiaMaker } from './_elysia_maker_core.js'

export const meta = {
  title: "Maker • fakeff2",
  description: 'Maker • fakeff2',
  usage: "{prefix}fakeff2 <teks>",
  category: "Elysia • Maker",
  emoji: "art",
  aliases: ["fakeff2"],
  hidden: false
}

export async function run(ctx) {
  try {
    return await elysiaMaker({ ...ctx, command: "fakeff2", rawArgs: ctx.rawArgs ?? "" }, "fakeff2")
  } catch (e) {
    const msg = "❌ " + String(e?.message || e).slice(0, 160)
    if (ctx.msg?.replyText) return ctx.msg.replyText(msg)
    return ctx.client.sendText(ctx.msg.chat.id, msg, { replyTo: ctx.msg.id })
  }
}
