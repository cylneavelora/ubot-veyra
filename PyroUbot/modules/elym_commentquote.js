import { elysiaMaker } from './_elysia_maker_core.js'

export const meta = {
  title: "Maker • commentquote",
  description: 'Maker • commentquote',
  usage: "{prefix}commentquote <teks>",
  category: "Elysia • Maker",
  emoji: "art",
  aliases: ["commentquote"],
  hidden: false
}

export async function run(ctx) {
  try {
    return await elysiaMaker({ ...ctx, command: "commentquote", rawArgs: ctx.rawArgs ?? "" }, "commentquote")
  } catch (e) {
    const msg = "❌ " + String(e?.message || e).slice(0, 160)
    if (ctx.msg?.replyText) return ctx.msg.replyText(msg)
    return ctx.client.sendText(ctx.msg.chat.id, msg, { replyTo: ctx.msg.id })
  }
}
