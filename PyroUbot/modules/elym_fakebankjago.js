import { elysiaMaker } from './_elysia_maker_core.js'

export const meta = {
  title: "Maker • fakebankjago",
  description: 'Maker • fakebankjago',
  usage: "{prefix}fakebankjago <teks>",
  category: "Elysia • Canvas",
  emoji: "art",
  aliases: ["fakebankjago"],
  hidden: false
}

export async function run(ctx) {
  try {
    return await elysiaMaker({ ...ctx, command: "fakebankjago", rawArgs: ctx.rawArgs ?? "" }, "fakebankjago")
  } catch (e) {
    const msg = "❌ " + String(e?.message || e).slice(0, 160)
    if (ctx.msg?.replyText) return ctx.msg.replyText(msg)
    return ctx.client.sendText(ctx.msg.chat.id, msg, { replyTo: ctx.msg.id })
  }
}
