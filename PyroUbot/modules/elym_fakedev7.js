import { elysiaMaker } from './_elysia_maker_core.js'

export const meta = {
  title: "Maker • fakedev7",
  description: 'Maker • fakedev7',
  usage: "{prefix}fakedev7 <teks>",
  category: "Elysia • Canvas",
  emoji: "art",
  aliases: ["fakedev7"],
  hidden: false
}

export async function run(ctx) {
  try {
    return await elysiaMaker({ ...ctx, command: "fakedev7", rawArgs: ctx.rawArgs ?? "" }, "fakedev7")
  } catch (e) {
    const msg = "❌ " + String(e?.message || e).slice(0, 160)
    if (ctx.msg?.replyText) return ctx.msg.replyText(msg)
    return ctx.client.sendText(ctx.msg.chat.id, msg, { replyTo: ctx.msg.id })
  }
}
