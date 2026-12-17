import { elysiaMaker } from './_elysia_maker_core.js'

export const meta = {
  title: "Maker • fakedev4",
  description: 'Maker • fakedev4',
  usage: "{prefix}fakedev4 <teks>",
  category: "Elysia • Maker",
  emoji: "art",
  aliases: ["fakedev4"],
  hidden: false
}

export async function run(ctx) {
  try {
    return await elysiaMaker({ ...ctx, command: "fakedev4", rawArgs: ctx.rawArgs ?? "" }, "fakedev4")
  } catch (e) {
    const msg = "❌ " + String(e?.message || e).slice(0, 160)
    if (ctx.msg?.replyText) return ctx.msg.replyText(msg)
    return ctx.client.sendText(ctx.msg.chat.id, msg, { replyTo: ctx.msg.id })
  }
}
