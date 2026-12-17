import { elysiaMaker } from './_elysia_maker_core.js'

export const meta = {
  title: "Maker • fakedev3",
  description: 'Maker • fakedev3',
  usage: "{prefix}fakedev3 <teks>",
  category: "Elysia • Maker",
  emoji: "art",
  aliases: ["fakedev3"],
  hidden: false
}

export async function run(ctx) {
  try {
    return await elysiaMaker({ ...ctx, command: "fakedev3", rawArgs: ctx.rawArgs ?? "" }, "fakedev3")
  } catch (e) {
    const msg = "❌ " + String(e?.message || e).slice(0, 160)
    if (ctx.msg?.replyText) return ctx.msg.replyText(msg)
    return ctx.client.sendText(ctx.msg.chat.id, msg, { replyTo: ctx.msg.id })
  }
}
