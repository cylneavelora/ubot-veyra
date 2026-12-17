import { elysiaMaker } from './_elysia_maker_core.js'

export const meta = {
  title: "Maker • o-p302",
  description: 'Maker • o-p302',
  usage: "{prefix}o-p302 <teks>",
  category: "Elysia • Maker",
  emoji: "art",
  aliases: ["o-p302"],
  hidden: false
}

export async function run(ctx) {
  try {
    return await elysiaMaker({ ...ctx, command: "o-p302", rawArgs: ctx.rawArgs ?? "" }, "o-p302")
  } catch (e) {
    const msg = "❌ " + String(e?.message || e).slice(0, 160)
    if (ctx.msg?.replyText) return ctx.msg.replyText(msg)
    return ctx.client.sendText(ctx.msg.chat.id, msg, { replyTo: ctx.msg.id })
  }
}
