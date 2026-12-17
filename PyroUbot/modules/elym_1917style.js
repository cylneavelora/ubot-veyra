import { elysiaMaker } from './_elysia_maker_core.js'

export const meta = {
  title: "Maker • 1917style",
  description: 'Maker • 1917style',
  usage: "{prefix}1917style <teks>",
  category: "Elysia • Maker",
  emoji: "art",
  aliases: ["1917style"],
  hidden: false
}

export async function run(ctx) {
  try {
    return await elysiaMaker({ ...ctx, command: "1917style", rawArgs: ctx.rawArgs ?? "" }, "1917style")
  } catch (e) {
    const msg = "❌ " + String(e?.message || e).slice(0, 160)
    if (ctx.msg?.replyText) return ctx.msg.replyText(msg)
    return ctx.client.sendText(ctx.msg.chat.id, msg, { replyTo: ctx.msg.id })
  }
}
