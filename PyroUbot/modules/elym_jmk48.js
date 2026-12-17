import { elysiaMaker } from './_elysia_maker_core.js'

export const meta = {
  title: "Maker • jmk48",
  description: 'Maker • jmk48',
  usage: "{prefix}jmk48 <teks>",
  category: "Elysia • Maker",
  emoji: "art",
  aliases: ["jmk48"],
  hidden: false
}

export async function run(ctx) {
  try {
    return await elysiaMaker({ ...ctx, command: "jmk48", rawArgs: ctx.rawArgs ?? "" }, "jmk48")
  } catch (e) {
    const msg = "❌ " + String(e?.message || e).slice(0, 160)
    if (ctx.msg?.replyText) return ctx.msg.replyText(msg)
    return ctx.client.sendText(ctx.msg.chat.id, msg, { replyTo: ctx.msg.id })
  }
}
