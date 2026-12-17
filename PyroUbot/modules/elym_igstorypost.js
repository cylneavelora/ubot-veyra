import { elysiaMaker } from './_elysia_maker_core.js'

export const meta = {
  title: "Maker • igstorypost",
  description: 'Maker • igstorypost',
  usage: "{prefix}igstorypost <teks>",
  category: "Elysia • Maker",
  emoji: "art",
  aliases: ["igstorypost"],
  hidden: false
}

export async function run(ctx) {
  try {
    return await elysiaMaker({ ...ctx, command: "igstorypost", rawArgs: ctx.rawArgs ?? "" }, "igstorypost")
  } catch (e) {
    const msg = "❌ " + String(e?.message || e).slice(0, 160)
    if (ctx.msg?.replyText) return ctx.msg.replyText(msg)
    return ctx.client.sendText(ctx.msg.chat.id, msg, { replyTo: ctx.msg.id })
  }
}
