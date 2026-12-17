import { elysiaMaker } from './_elysia_maker_core.js'

export const meta = {
  title: "Maker • fakestory3",
  description: 'Maker • fakestory3',
  usage: "{prefix}fakestory3 <teks>",
  category: "Elysia • Canvas",
  emoji: "art",
  aliases: ["fakestory3"],
  hidden: false
}

export async function run(ctx) {
  try {
    return await elysiaMaker({ ...ctx, command: "fakestory3", rawArgs: ctx.rawArgs ?? "" }, "fakestory3")
  } catch (e) {
    const msg = "❌ " + String(e?.message || e).slice(0, 160)
    if (ctx.msg?.replyText) return ctx.msg.replyText(msg)
    return ctx.client.sendText(ctx.msg.chat.id, msg, { replyTo: ctx.msg.id })
  }
}
