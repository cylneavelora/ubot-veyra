import { elysiaMaker } from './_elysia_maker_core.js'

export const meta = {
  title: "Maker • iqcv3",
  description: 'Maker • iqcv3',
  usage: "{prefix}iqcv3 <teks>",
  category: "Elysia • Maker",
  emoji: "art",
  aliases: ["iqcv3"],
  hidden: false
}

export async function run(ctx) {
  try {
    return await elysiaMaker({ ...ctx, command: "iqcv3", rawArgs: ctx.rawArgs ?? "" }, "iqcv3")
  } catch (e) {
    const msg = "❌ " + String(e?.message || e).slice(0, 160)
    if (ctx.msg?.replyText) return ctx.msg.replyText(msg)
    return ctx.client.sendText(ctx.msg.chat.id, msg, { replyTo: ctx.msg.id })
  }
}
