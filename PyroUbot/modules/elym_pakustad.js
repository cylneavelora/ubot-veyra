import { elysiaMaker } from './_elysia_maker_core.js'

export const meta = {
  title: "Maker • pakustad",
  description: "Pak Ustad Q&A card",
  usage: "{prefix}pakustad <pertanyaan>",
  category: "Elysia • Maker",
  emoji: "art",
  aliases: ["pakustad"],
  hidden: false
}

export async function run(ctx) {
  try {
    return await elysiaMaker({ ...ctx, command: "pakustad", rawArgs: ctx.rawArgs ?? "" }, "pakustad")
  } catch (e) {
    const msg = "❌ " + String(e?.message || e).slice(0, 160)
    if (ctx.msg?.replyText) return ctx.msg.replyText(msg)
    return ctx.client.sendText(ctx.msg.chat.id, msg, { replyTo: ctx.msg.id })
  }
}
