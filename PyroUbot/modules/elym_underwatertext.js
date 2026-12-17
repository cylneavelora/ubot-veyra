import { elysiaMaker } from './_elysia_maker_core.js'

export const meta = {
  title: "Maker • underwatertext",
  description: 'Maker • underwatertext',
  usage: "{prefix}underwatertext <teks>",
  category: "Elysia • Maker",
  emoji: "art",
  aliases: ["underwatertext"],
  hidden: false
}

export async function run(ctx) {
  try {
    return await elysiaMaker({ ...ctx, command: "underwatertext", rawArgs: ctx.rawArgs ?? "" }, "underwatertext")
  } catch (e) {
    const msg = "❌ " + String(e?.message || e).slice(0, 160)
    if (ctx.msg?.replyText) return ctx.msg.replyText(msg)
    return ctx.client.sendText(ctx.msg.chat.id, msg, { replyTo: ctx.msg.id })
  }
}
