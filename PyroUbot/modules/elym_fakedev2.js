import { elysiaMaker } from './_elysia_maker_core.js'

export const meta = {
  title: "Maker • fakedev2",
  description: 'Maker • fakedev2',
  usage: "{prefix}fakedev2 <teks>",
  category: "Elysia • Maker",
  emoji: "art",
  aliases: ["fakedev2"],
  hidden: false
}

export async function run(ctx) {
  try {
    return await elysiaMaker({ ...ctx, command: "fakedev2", rawArgs: ctx.rawArgs ?? "" }, "fakedev2")
  } catch (e) {
    const msg = "❌ " + String(e?.message || e).slice(0, 160)
    if (ctx.msg?.replyText) return ctx.msg.replyText(msg)
    return ctx.client.sendText(ctx.msg.chat.id, msg, { replyTo: ctx.msg.id })
  }
}
