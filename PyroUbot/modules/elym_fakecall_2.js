import { elysiaMaker } from './_elysia_maker_core.js'

export const meta = {
  title: "Maker • fakecall-2",
  description: 'Maker • fakecall-2',
  usage: "{prefix}fakecall-2 <teks>",
  category: "Elysia • Maker",
  emoji: "art",
  aliases: ["fakecall-2"],
  hidden: false
}

export async function run(ctx) {
  try {
    return await elysiaMaker({ ...ctx, command: "fakecall-2", rawArgs: ctx.rawArgs ?? "" }, "fakecall-2")
  } catch (e) {
    const msg = "❌ " + String(e?.message || e).slice(0, 160)
    if (ctx.msg?.replyText) return ctx.msg.replyText(msg)
    return ctx.client.sendText(ctx.msg.chat.id, msg, { replyTo: ctx.msg.id })
  }
}
