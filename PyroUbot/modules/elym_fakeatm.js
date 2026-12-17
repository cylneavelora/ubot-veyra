import { elysiaMaker } from './_elysia_maker_core.js'

export const meta = {
  title: "Maker • fakeatm",
  description: 'Maker • fakeatm',
  usage: "{prefix}fakeatm <teks>",
  category: "Elysia • Maker",
  emoji: "art",
  aliases: ["fakeatm"],
  hidden: false
}

export async function run(ctx) {
  try {
    return await elysiaMaker({ ...ctx, command: "fakeatm", rawArgs: ctx.rawArgs ?? "" }, "fakeatm")
  } catch (e) {
    const msg = "❌ " + String(e?.message || e).slice(0, 160)
    if (ctx.msg?.replyText) return ctx.msg.replyText(msg)
    return ctx.client.sendText(ctx.msg.chat.id, msg, { replyTo: ctx.msg.id })
  }
}
