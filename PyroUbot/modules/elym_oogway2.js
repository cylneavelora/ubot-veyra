import { elysiaMaker } from './_elysia_maker_core.js'

export const meta = {
  title: "Maker • oogway2",
  description: 'Maker • oogway2',
  usage: "{prefix}oogway2 <teks>",
  category: "Elysia • Maker",
  emoji: "art",
  aliases: ["oogway2"],
  hidden: false
}

export async function run(ctx) {
  try {
    return await elysiaMaker({ ...ctx, command: "oogway2", rawArgs: ctx.rawArgs ?? "" }, "oogway2")
  } catch (e) {
    const msg = "❌ " + String(e?.message || e).slice(0, 160)
    if (ctx.msg?.replyText) return ctx.msg.replyText(msg)
    return ctx.client.sendText(ctx.msg.chat.id, msg, { replyTo: ctx.msg.id })
  }
}
