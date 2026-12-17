import { elysiaMaker } from './_elysia_maker_core.js'

export const meta = {
  title: "Maker • fakestoryv3",
  description: 'Maker • fakestoryv3',
  usage: "{prefix}fakestoryv3 <teks>",
  category: "Elysia • Maker",
  emoji: "art",
  aliases: ["fakestoryv3"],
  hidden: false
}

export async function run(ctx) {
  try {
    return await elysiaMaker({ ...ctx, command: "fakestoryv3", rawArgs: ctx.rawArgs ?? "" }, "fakestoryv3")
  } catch (e) {
    const msg = "❌ " + String(e?.message || e).slice(0, 160)
    if (ctx.msg?.replyText) return ctx.msg.replyText(msg)
    return ctx.client.sendText(ctx.msg.chat.id, msg, { replyTo: ctx.msg.id })
  }
}
