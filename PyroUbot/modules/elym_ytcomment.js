import { elysiaMaker } from './_elysia_maker_core.js'

export const meta = {
  title: "Maker • ytcomment",
  description: 'Maker • ytcomment',
  usage: "{prefix}ytcomment <teks>",
  category: "Elysia • Maker",
  emoji: "art",
  aliases: ["ytcomment"],
  hidden: false
}

export async function run(ctx) {
  try {
    return await elysiaMaker({ ...ctx, command: "ytcomment", rawArgs: ctx.rawArgs ?? "" }, "ytcomment")
  } catch (e) {
    const msg = "❌ " + String(e?.message || e).slice(0, 160)
    if (ctx.msg?.replyText) return ctx.msg.replyText(msg)
    return ctx.client.sendText(ctx.msg.chat.id, msg, { replyTo: ctx.msg.id })
  }
}
